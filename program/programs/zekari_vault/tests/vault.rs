use {
    anchor_lang::{
        prelude::{Clock, Pubkey},
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    anchor_spl::{
        associated_token::{get_associated_token_address, ID as ATA_ID},
        token::{spl_token, ID as TOKEN_ID},
    },
    litesvm::LiteSVM,
    solana_account::Account,
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_program_option::COption,
    solana_program_pack::Pack,
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
    zekari_vault::{accounts as acc, instruction as ix, Escrow, EscrowState, Mandate, MandateParams, REFUND_WINDOW, SHIP_DEADLINE},
};

const ID: u64 = 7;
const MAX_TOTAL: u64 = 50_000;
const PER_TX: u64 = 20_000;
const THRESHOLD: u64 = 15_000;
const DEPOSIT: u64 = 100_000;
const CATEGORY: u8 = 2;

struct T {
    svm: LiteSVM,
    owner: Keypair,
    agent: Keypair,
    arbiter: Keypair,
    merchant: Pubkey,
    merchant_token: Pubkey,
    mint: Pubkey,
    mandate: Pubkey,
    vault: Pubkey,
}

fn put_token(svm: &mut LiteSVM, addr: Pubkey, data: Vec<u8>) {
    let lamports = svm.minimum_balance_for_rent_exemption(data.len());
    svm.set_account(addr, Account { lamports, data, owner: TOKEN_ID, executable: false, rent_epoch: 0 }).unwrap();
}

fn token_account(svm: &mut LiteSVM, addr: Pubkey, mint: Pubkey, owner: Pubkey, amount: u64) {
    let mut data = vec![0; spl_token::state::Account::LEN];
    spl_token::state::Account {
        mint,
        owner,
        amount,
        delegate: COption::None,
        state: spl_token::state::AccountState::Initialized,
        is_native: COption::None,
        delegated_amount: 0,
        close_authority: COption::None,
    }
    .pack_into_slice(&mut data);
    put_token(svm, addr, data);
}

fn setup() -> T {
    let mut svm = LiteSVM::new();
    svm.add_program(zekari_vault::id(), include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/zekari_vault.so"))).unwrap();
    let mut clock: Clock = svm.get_sysvar();
    clock.unix_timestamp = 1_800_000_000;
    svm.set_sysvar(&clock);

    let (owner, agent, arbiter) = (Keypair::new(), Keypair::new(), Keypair::new());
    for k in [&owner, &agent, &arbiter] {
        svm.airdrop(&k.pubkey(), 10_000_000_000).unwrap();
    }
    let merchant = Pubkey::new_unique();

    let mint = Pubkey::new_unique();
    let mut data = vec![0; spl_token::state::Mint::LEN];
    spl_token::state::Mint { mint_authority: COption::None, supply: DEPOSIT, decimals: 2, is_initialized: true, freeze_authority: COption::None }
        .pack_into_slice(&mut data);
    put_token(&mut svm, mint, data);

    let owner_token = Pubkey::new_unique();
    token_account(&mut svm, owner_token, mint, owner.pubkey(), DEPOSIT);
    let merchant_token = Pubkey::new_unique();
    token_account(&mut svm, merchant_token, mint, merchant, 0);

    let mandate = Pubkey::find_program_address(&[b"mandate", owner.pubkey().as_ref(), &ID.to_le_bytes()], &zekari_vault::id()).0;
    let vault = get_associated_token_address(&mandate, &mint);
    let mut t = T { svm, owner, agent, arbiter, merchant, merchant_token, mint, mandate, vault };

    let params = MandateParams {
        agent: t.agent.pubkey(),
        arbiter: t.arbiter.pubkey(),
        max_total: MAX_TOTAL,
        max_per_tx: PER_TX,
        approval_threshold: THRESHOLD,
        categories: 1 | (1 << CATEGORY),
        merchants: [merchant, Pubkey::default(), Pubkey::default(), Pubkey::default()],
        expires_at: 1_800_000_000 + 3600,
        intent_hash: [9; 32],
    };
    let accounts = acc::CreateMandate {
        owner: t.owner.pubkey(),
        mandate,
        mint,
        vault,
        owner_token,
        token_program: TOKEN_ID,
        associated_token_program: ATA_ID,
        system_program: system_program::ID,
    };
    let owner = t.owner.insecure_clone();
    t.send(accounts.to_account_metas(None), ix::CreateMandate { id: ID, params, deposit: DEPOSIT }.data(), &[&owner]).unwrap();
    t
}

impl T {
    fn send(&mut self, metas: Vec<anchor_lang::prelude::AccountMeta>, data: Vec<u8>, signers: &[&Keypair]) -> Result<(), String> {
        let ix = Instruction::new_with_bytes(zekari_vault::id(), &data, metas);
        let msg = Message::new_with_blockhash(&[ix], Some(&signers[0].pubkey()), &self.svm.latest_blockhash());
        let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), signers).unwrap();
        let res = self.svm.send_transaction(tx);
        self.svm.expire_blockhash(); // so the same tx can be sent twice
        res.map(|_| ()).map_err(|e| e.meta.logs.join("\n"))
    }

    fn escrow(&self, order_id: u64) -> Pubkey {
        Pubkey::find_program_address(&[b"escrow", self.mandate.as_ref(), &order_id.to_le_bytes()], &zekari_vault::id()).0
    }

    fn pay_as(&mut self, order_id: u64, amount: u64, category: u8, merchant: Pubkey, with_owner: bool) -> Result<(), String> {
        let escrow = self.escrow(order_id);
        let accounts = acc::Pay {
            agent: self.agent.pubkey(),
            owner: with_owner.then(|| self.owner.pubkey()),
            mandate: self.mandate,
            merchant,
            escrow,
            vault: self.vault,
            escrow_token: get_associated_token_address(&escrow, &self.mint),
            mint: self.mint,
            token_program: TOKEN_ID,
            associated_token_program: ATA_ID,
            system_program: system_program::ID,
        };
        let (agent, owner) = (self.agent.insecure_clone(), self.owner.insecure_clone());
        let signers: Vec<&Keypair> = if with_owner { vec![&agent, &owner] } else { vec![&agent] };
        self.send(accounts.to_account_metas(None), ix::Pay { order_id, amount, category, cart_hash: [1; 32] }.data(), &signers)
    }

    fn pay(&mut self, order_id: u64, amount: u64) -> Result<(), String> {
        let merchant = self.merchant;
        self.pay_as(order_id, amount, CATEGORY, merchant, false)
    }

    fn arbiter_action(&mut self, order_id: u64, data: Vec<u8>) -> Result<(), String> {
        let accounts = acc::ArbiterAction { arbiter: self.arbiter.pubkey(), mandate: self.mandate, escrow: self.escrow(order_id) };
        let arbiter = self.arbiter.insecure_clone();
        self.send(accounts.to_account_metas(None), data, &[&arbiter])
    }

    fn confirm(&mut self, order_id: u64) -> Result<(), String> {
        self.arbiter_action(order_id, ix::ConfirmDelivery { _order_id: order_id }.data())
    }

    fn refund(&mut self, order_id: u64) -> Result<(), String> {
        let escrow = self.escrow(order_id);
        let accounts = acc::Refund {
            arbiter: self.arbiter.pubkey(),
            mandate: self.mandate,
            escrow,
            escrow_token: get_associated_token_address(&escrow, &self.mint),
            vault: self.vault,
            mint: self.mint,
            token_program: TOKEN_ID,
        };
        let arbiter = self.arbiter.insecure_clone();
        self.send(accounts.to_account_metas(None), ix::Refund { order_id }.data(), &[&arbiter])
    }

    // permissionless, so a random wallet pays the fee
    fn release(&mut self, order_id: u64) -> Result<(), String> {
        let escrow = self.escrow(order_id);
        let accounts = acc::Release {
            mandate: self.mandate,
            escrow,
            escrow_token: get_associated_token_address(&escrow, &self.mint),
            merchant_token: self.merchant_token,
            mint: self.mint,
            token_program: TOKEN_ID,
        };
        let anyone = Keypair::new();
        self.svm.airdrop(&anyone.pubkey(), 1_000_000_000).unwrap();
        self.send(accounts.to_account_metas(None), ix::Release { order_id }.data(), &[&anyone])
    }

    fn warp(&mut self, seconds: i64) {
        let mut clock: Clock = self.svm.get_sysvar();
        clock.unix_timestamp += seconds;
        self.svm.set_sysvar(&clock);
    }

    fn balance(&self, addr: Pubkey) -> u64 {
        spl_token::state::Account::unpack(&self.svm.get_account(&addr).unwrap().data).unwrap().amount
    }

    fn mandate_state(&self) -> Mandate {
        Mandate::try_deserialize(&mut self.svm.get_account(&self.mandate).unwrap().data.as_slice()).unwrap()
    }

    fn escrow_state(&self, order_id: u64) -> Escrow {
        Escrow::try_deserialize(&mut self.svm.get_account(&self.escrow(order_id)).unwrap().data.as_slice()).unwrap()
    }
}

fn fails_with(res: Result<(), String>, code: &str) {
    let logs = res.expect_err(&format!("expected {code}"));
    assert!(logs.contains(&format!("Error Code: {code}")), "expected {code}, got:\n{logs}");
}

#[test]
fn pay_confirm_refund() {
    let mut t = setup();
    assert_eq!(t.balance(t.vault), DEPOSIT);
    t.pay(1, 12_000).unwrap();
    assert_eq!(t.balance(t.vault), DEPOSIT - 12_000);
    assert_eq!(t.mandate_state().spent, 12_000);
    assert!(t.escrow_state(1).state == EscrowState::Funded);

    t.confirm(1).unwrap();
    t.refund(1).unwrap();
    assert_eq!(t.balance(t.vault), DEPOSIT);
    assert_eq!(t.mandate_state().spent, 0);
    assert!(t.escrow_state(1).state == EscrowState::Refunded);
    fails_with(t.refund(1), "WrongState");
}

#[test]
fn pay_confirm_release() {
    let mut t = setup();
    t.pay(1, 12_000).unwrap();
    fails_with(t.release(1), "WrongState"); // not delivered yet
    t.confirm(1).unwrap();
    fails_with(t.confirm(1), "WrongState");
    fails_with(t.release(1), "WindowClosed");

    t.warp(REFUND_WINDOW + 1);
    fails_with(t.refund(1), "WindowClosed");
    t.release(1).unwrap();
    assert_eq!(t.balance(t.merchant_token), 12_000);
    assert_eq!(t.mandate_state().spent, 12_000); // released money stays spent
    assert!(t.escrow_state(1).state == EscrowState::Released);
}

#[test]
fn never_shipped_refund_after_deadline() {
    let mut t = setup();
    t.pay(1, 12_000).unwrap();
    fails_with(t.refund(1), "WindowClosed");
    t.warp(SHIP_DEADLINE + 1);
    t.refund(1).unwrap();
    assert_eq!(t.balance(t.vault), DEPOSIT);
    assert_eq!(t.mandate_state().spent, 0);
}

#[test]
fn mandate_checks() {
    let mut t = setup();
    let (merchant, stranger) = (t.merchant, Pubkey::new_unique());
    fails_with(t.pay_as(1, 1_000, CATEGORY, stranger, false), "MerchantNotAllowed");
    fails_with(t.pay_as(1, 1_000, CATEGORY, Pubkey::default(), false), "MerchantNotAllowed");
    fails_with(t.pay_as(1, 1_000, 1, merchant, false), "CategoryNotAllowed");
    fails_with(t.pay(1, PER_TX + 1), "OverPerTxLimit");
    fails_with(t.pay(1, THRESHOLD + 1), "NeedsApproval");

    // above the threshold the owner co-signs
    t.pay_as(1, PER_TX, CATEGORY, merchant, true).unwrap();
    t.pay_as(2, PER_TX, CATEGORY, merchant, true).unwrap();
    fails_with(t.pay(3, MAX_TOTAL - 2 * PER_TX + 1), "OverTotalLimit");
    t.pay(3, MAX_TOTAL - 2 * PER_TX).unwrap();
    assert_eq!(t.mandate_state().spent, MAX_TOTAL);
}

#[test]
fn expired_and_revoked() {
    let mut t = setup();
    t.warp(3600);
    fails_with(t.pay(1, 1_000), "MandateExpired");

    let mut t = setup();
    let accounts = acc::Revoke { owner: t.owner.pubkey(), mandate: t.mandate };
    let owner = t.owner.insecure_clone();
    t.send(accounts.to_account_metas(None), ix::Revoke {}.data(), &[&owner]).unwrap();
    fails_with(t.pay(1, 1_000), "Revoked");
}

#[test]
fn only_the_agent_pays() {
    let mut t = setup();
    t.agent = t.arbiter.insecure_clone();
    fails_with(t.pay(1, 1_000), "ConstraintHasOne");
}

#[test]
fn rail_record_and_void() {
    let mut t = setup();
    let escrow = t.escrow(5);
    let accounts = acc::RecordRailSpend { agent: t.agent.pubkey(), mandate: t.mandate, merchant: t.merchant, escrow, system_program: system_program::ID };
    let agent = t.agent.insecure_clone();
    t.send(accounts.to_account_metas(None), ix::RecordRailSpend { order_id: 5, amount: 9_000, category: CATEGORY }.data(), &[&agent]).unwrap();
    assert_eq!(t.mandate_state().spent, 9_000);
    assert_eq!(t.balance(t.vault), DEPOSIT); // no tokens move on the card rail

    t.confirm(5).unwrap(); // only stamps the date
    assert!(t.escrow_state(5).state == EscrowState::RailRecorded);
    t.arbiter_action(5, ix::VoidRailSpend { _order_id: 5 }.data()).unwrap();
    assert_eq!(t.mandate_state().spent, 0);
    fails_with(t.arbiter_action(5, ix::VoidRailSpend { _order_id: 5 }.data()), "WrongState");
}

impl T {
    fn open_dispute(&mut self, order_id: u64) -> Result<(), String> {
        self.arbiter_action(order_id, ix::OpenDispute { _order_id: order_id }.data())
    }

    fn resolve_release(&mut self, order_id: u64) -> Result<(), String> {
        let escrow = self.escrow(order_id);
        let accounts = acc::ResolveRelease {
            arbiter: self.arbiter.pubkey(),
            mandate: self.mandate,
            escrow,
            escrow_token: get_associated_token_address(&escrow, &self.mint),
            merchant_token: self.merchant_token,
            mint: self.mint,
            token_program: TOKEN_ID,
        };
        let arbiter = self.arbiter.insecure_clone();
        self.send(accounts.to_account_metas(None), ix::ResolveRelease { order_id }.data(), &[&arbiter])
    }
}

#[test]
fn dispute_freezes_then_refund() {
    let mut t = setup();
    t.pay(1, 12_000).unwrap();
    fails_with(t.open_dispute(1), "WrongState"); // not delivered
    t.confirm(1).unwrap();
    t.open_dispute(1).unwrap();
    assert!(t.escrow_state(1).state == EscrowState::Disputed);

    t.warp(REFUND_WINDOW + 60);
    fails_with(t.release(1), "WrongState"); // nobody can sneak the money out
    t.refund(1).unwrap(); // the human decides late, still works
    assert_eq!(t.balance(t.vault), DEPOSIT);
    assert_eq!(t.mandate_state().spent, 0);
}

#[test]
fn dispute_resolved_for_the_shop() {
    let mut t = setup();
    t.pay(1, 12_000).unwrap();
    t.confirm(1).unwrap();
    fails_with(t.resolve_release(1), "WrongState"); // only disputed orders
    t.open_dispute(1).unwrap();
    t.resolve_release(1).unwrap();
    assert_eq!(t.balance(t.merchant_token), 12_000);
    assert!(t.escrow_state(1).state == EscrowState::Released);
}

#[test]
fn dispute_too_late() {
    let mut t = setup();
    t.pay(1, 12_000).unwrap();
    t.confirm(1).unwrap();
    t.warp(REFUND_WINDOW + 1);
    fails_with(t.open_dispute(1), "WindowClosed");
}
