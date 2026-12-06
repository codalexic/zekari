use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("4j791EequDRgZN7EFdsrHo6neXqpbho7RsTgYoGTmAG7");

// demo numbers; a real shop would use days
pub const REFUND_WINDOW: i64 = 120;
// paid but never shipped: the arbiter may refund after this
pub const SHIP_DEADLINE: i64 = 600;

#[program]
pub mod zekari_vault {
    use super::*;

    pub fn create_mandate(ctx: Context<CreateMandate>, id: u64, params: MandateParams, deposit: u64) -> Result<()> {
        ctx.accounts.mandate.set_inner(Mandate {
            owner: ctx.accounts.owner.key(),
            agent: params.agent,
            arbiter: params.arbiter,
            mint: ctx.accounts.mint.key(),
            id,
            max_total: params.max_total,
            max_per_tx: params.max_per_tx,
            approval_threshold: params.approval_threshold,
            spent: 0,
            categories: params.categories,
            merchants: params.merchants,
            expires_at: params.expires_at,
            intent_hash: params.intent_hash,
            revoked: false,
            bump: ctx.bumps.mandate,
        });
        if deposit > 0 {
            let accounts = Transfer {
                from: ctx.accounts.owner_token.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.owner.to_account_info(),
            };
            token::transfer(CpiContext::new(Token::id(), accounts), deposit)?;
        }
        Ok(())
    }

    pub fn pay(ctx: Context<Pay>, order_id: u64, amount: u64, category: u8, cart_hash: [u8; 32]) -> Result<()> {
        let merchant = ctx.accounts.merchant.key();
        let owner_signed = ctx.accounts.owner.is_some();
        let mandate = &mut ctx.accounts.mandate;
        check(mandate, merchant, category, amount, owner_signed)?;
        mandate.spent += amount;

        ctx.accounts.escrow.set_inner(Escrow {
            mandate: mandate.key(),
            order_id,
            merchant,
            amount,
            category,
            cart_hash,
            state: EscrowState::Funded,
            funded_at: Clock::get()?.unix_timestamp,
            delivered_at: 0,
            bump: ctx.bumps.escrow,
        });

        // the mandate PDA owns the vault, so it signs the move into escrow
        let id = mandate.id.to_le_bytes();
        let seeds: &[&[u8]] = &[b"mandate", mandate.owner.as_ref(), &id, &[mandate.bump]];
        let accounts = Transfer {
            from: ctx.accounts.vault.to_account_info(),
            to: ctx.accounts.escrow_token.to_account_info(),
            authority: mandate.to_account_info(),
        };
        token::transfer(CpiContext::new_with_signer(Token::id(), accounts, &[seeds]), amount)
    }

    // TBC card payment: same checks, the budget moves, no tokens do
    pub fn record_rail_spend(ctx: Context<RecordRailSpend>, order_id: u64, amount: u64, category: u8) -> Result<()> {
        let merchant = ctx.accounts.merchant.key();
        let mandate = &mut ctx.accounts.mandate;
        // the bank does its own 3-D Secure, so no owner co-sign here
        check(mandate, merchant, category, amount, true)?;
        mandate.spent += amount;
        ctx.accounts.escrow.set_inner(Escrow {
            mandate: mandate.key(),
            order_id,
            merchant,
            amount,
            category,
            cart_hash: [0; 32],
            state: EscrowState::RailRecorded,
            funded_at: Clock::get()?.unix_timestamp,
            delivered_at: 0,
            bump: ctx.bumps.escrow,
        });
        Ok(())
    }

    pub fn void_rail_spend(ctx: Context<ArbiterAction>, _order_id: u64) -> Result<()> {
        let escrow = &mut ctx.accounts.escrow;
        require!(escrow.state == EscrowState::RailRecorded, VaultError::WrongState);
        escrow.state = EscrowState::RailVoided;
        ctx.accounts.mandate.spent -= escrow.amount;
        Ok(())
    }

    pub fn confirm_delivery(ctx: Context<ArbiterAction>, _order_id: u64) -> Result<()> {
        let escrow = &mut ctx.accounts.escrow;
        match escrow.state {
            EscrowState::Funded => escrow.state = EscrowState::Delivered,
            EscrowState::RailRecorded => {} // tbc: the bank already paid, only the date matters
            _ => return err!(VaultError::WrongState),
        }
        escrow.delivered_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    pub fn refund(ctx: Context<Refund>, order_id: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let escrow = &ctx.accounts.escrow;
        match escrow.state {
            EscrowState::Delivered => require!(now - escrow.delivered_at <= REFUND_WINDOW, VaultError::WindowClosed),
            EscrowState::Funded => require!(now - escrow.funded_at > SHIP_DEADLINE, VaultError::WindowClosed),
            EscrowState::Disputed => {} // the arbiter froze it inside the window, so no clock now
            _ => return err!(VaultError::WrongState),
        }

        let order = order_id.to_le_bytes();
        let mandate_key = ctx.accounts.mandate.key();
        let seeds: &[&[u8]] = &[b"escrow", mandate_key.as_ref(), &order, &[escrow.bump]];
        let accounts = Transfer {
            from: ctx.accounts.escrow_token.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
            authority: ctx.accounts.escrow.to_account_info(),
        };
        token::transfer(CpiContext::new_with_signer(Token::id(), accounts, &[seeds]), escrow.amount)?;

        ctx.accounts.mandate.spent -= escrow.amount;
        ctx.accounts.escrow.state = EscrowState::Refunded;
        Ok(())
    }

    // anyone can call it once the window is over: the shop gets paid even if we vanish
    pub fn release(ctx: Context<Release>, order_id: u64) -> Result<()> {
        let escrow = &ctx.accounts.escrow;
        require!(escrow.state == EscrowState::Delivered, VaultError::WrongState);
        require!(Clock::get()?.unix_timestamp - escrow.delivered_at > REFUND_WINDOW, VaultError::WindowClosed);
        pay_merchant(&mut ctx.accounts.escrow, &ctx.accounts.escrow_token, &ctx.accounts.merchant_token, ctx.accounts.mandate.key(), order_id)
    }

    // the buyer complained in time: freeze the escrow until a human decides
    pub fn open_dispute(ctx: Context<ArbiterAction>, _order_id: u64) -> Result<()> {
        let escrow = &mut ctx.accounts.escrow;
        require!(escrow.state == EscrowState::Delivered, VaultError::WrongState);
        require!(Clock::get()?.unix_timestamp - escrow.delivered_at <= REFUND_WINDOW, VaultError::WindowClosed);
        escrow.state = EscrowState::Disputed;
        Ok(())
    }

    // the human sided with the shop
    pub fn resolve_release(ctx: Context<ResolveRelease>, order_id: u64) -> Result<()> {
        require!(ctx.accounts.escrow.state == EscrowState::Disputed, VaultError::WrongState);
        pay_merchant(&mut ctx.accounts.escrow, &ctx.accounts.escrow_token, &ctx.accounts.merchant_token, ctx.accounts.mandate.key(), order_id)
    }

    pub fn revoke(ctx: Context<Revoke>) -> Result<()> {
        ctx.accounts.mandate.revoked = true;
        Ok(())
    }
}

fn pay_merchant<'info>(
    escrow: &mut Account<'info, Escrow>,
    escrow_token: &Account<'info, TokenAccount>,
    merchant_token: &Account<'info, TokenAccount>,
    mandate_key: Pubkey,
    order_id: u64,
) -> Result<()> {
    let order = order_id.to_le_bytes();
    let seeds: &[&[u8]] = &[b"escrow", mandate_key.as_ref(), &order, &[escrow.bump]];
    let accounts = Transfer {
        from: escrow_token.to_account_info(),
        to: merchant_token.to_account_info(),
        authority: escrow.to_account_info(),
    };
    token::transfer(CpiContext::new_with_signer(Token::id(), accounts, &[seeds]), escrow.amount)?;
    escrow.state = EscrowState::Released;
    Ok(())
}

// same order as gateway/src/chain/mock.ts, so mock and devnet fail the same way
fn check(m: &Mandate, merchant: Pubkey, category: u8, amount: u64, owner_signed: bool) -> Result<()> {
    require!(!m.revoked, VaultError::Revoked);
    require!(Clock::get()?.unix_timestamp < m.expires_at, VaultError::MandateExpired);
    require!(merchant != Pubkey::default() && m.merchants.contains(&merchant), VaultError::MerchantNotAllowed);
    require!(category < 64 && m.categories & (1 << category) != 0, VaultError::CategoryNotAllowed);
    require!(amount <= m.max_per_tx, VaultError::OverPerTxLimit);
    require!(m.spent.checked_add(amount).is_some_and(|total| total <= m.max_total), VaultError::OverTotalLimit);
    require!(amount <= m.approval_threshold || owner_signed, VaultError::NeedsApproval);
    Ok(())
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct MandateParams {
    pub agent: Pubkey,
    pub arbiter: Pubkey,
    pub max_total: u64,
    pub max_per_tx: u64,
    pub approval_threshold: u64,
    pub categories: u64, // bit i = CATEGORIES[i] in @zekari/shared
    pub merchants: [Pubkey; 4], // unused slots stay Pubkey::default()
    pub expires_at: i64,
    pub intent_hash: [u8; 32],
}

#[account]
#[derive(InitSpace)]
pub struct Mandate {
    pub owner: Pubkey,
    pub agent: Pubkey,
    pub arbiter: Pubkey,
    pub mint: Pubkey,
    pub id: u64,
    pub max_total: u64,
    pub max_per_tx: u64,
    pub approval_threshold: u64,
    pub spent: u64,
    pub categories: u64,
    pub merchants: [Pubkey; 4],
    pub expires_at: i64,
    pub intent_hash: [u8; 32],
    pub revoked: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Escrow {
    pub mandate: Pubkey,
    pub order_id: u64,
    pub merchant: Pubkey,
    pub amount: u64,
    pub category: u8,
    pub cart_hash: [u8; 32],
    pub state: EscrowState,
    pub funded_at: i64,
    pub delivered_at: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum EscrowState {
    Funded,
    Delivered,
    Refunded,
    Released,
    RailRecorded,
    RailVoided,
    Disputed, // last, so the older states keep their numbers
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateMandate<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + Mandate::INIT_SPACE, seeds = [b"mandate", owner.key().as_ref(), &id.to_le_bytes()], bump)]
    pub mandate: Account<'info, Mandate>,
    pub mint: Account<'info, Mint>,
    #[account(init, payer = owner, associated_token::mint = mint, associated_token::authority = mandate)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = owner)]
    pub owner_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(order_id: u64)]
pub struct Pay<'info> {
    #[account(mut)]
    pub agent: Signer<'info>,
    // only above the approval threshold; must be the mandate's owner
    #[account(address = mandate.owner @ VaultError::NeedsApproval)]
    pub owner: Option<Signer<'info>>,
    #[account(mut, has_one = agent, has_one = mint)]
    pub mandate: Account<'info, Mandate>,
    /// CHECK: only the address is used, checked against mandate.merchants
    pub merchant: UncheckedAccount<'info>,
    #[account(init, payer = agent, space = 8 + Escrow::INIT_SPACE, seeds = [b"escrow", mandate.key().as_ref(), &order_id.to_le_bytes()], bump)]
    pub escrow: Account<'info, Escrow>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = mandate)]
    pub vault: Account<'info, TokenAccount>,
    #[account(init, payer = agent, associated_token::mint = mint, associated_token::authority = escrow)]
    pub escrow_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(order_id: u64)]
pub struct RecordRailSpend<'info> {
    #[account(mut)]
    pub agent: Signer<'info>,
    #[account(mut, has_one = agent)]
    pub mandate: Account<'info, Mandate>,
    /// CHECK: only the address is used, checked against mandate.merchants
    pub merchant: UncheckedAccount<'info>,
    #[account(init, payer = agent, space = 8 + Escrow::INIT_SPACE, seeds = [b"escrow", mandate.key().as_ref(), &order_id.to_le_bytes()], bump)]
    pub escrow: Account<'info, Escrow>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(order_id: u64)]
pub struct ArbiterAction<'info> {
    pub arbiter: Signer<'info>,
    #[account(mut, has_one = arbiter)]
    pub mandate: Account<'info, Mandate>,
    #[account(mut, seeds = [b"escrow", mandate.key().as_ref(), &order_id.to_le_bytes()], bump = escrow.bump)]
    pub escrow: Account<'info, Escrow>,
}

#[derive(Accounts)]
#[instruction(order_id: u64)]
pub struct Refund<'info> {
    pub arbiter: Signer<'info>,
    #[account(mut, has_one = arbiter, has_one = mint)]
    pub mandate: Account<'info, Mandate>,
    #[account(mut, seeds = [b"escrow", mandate.key().as_ref(), &order_id.to_le_bytes()], bump = escrow.bump)]
    pub escrow: Account<'info, Escrow>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = escrow)]
    pub escrow_token: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = mandate)]
    pub vault: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(order_id: u64)]
pub struct Release<'info> {
    #[account(has_one = mint)]
    pub mandate: Account<'info, Mandate>,
    #[account(mut, seeds = [b"escrow", mandate.key().as_ref(), &order_id.to_le_bytes()], bump = escrow.bump)]
    pub escrow: Account<'info, Escrow>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = escrow)]
    pub escrow_token: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, constraint = merchant_token.owner == escrow.merchant @ VaultError::MerchantNotAllowed)]
    pub merchant_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(order_id: u64)]
pub struct ResolveRelease<'info> {
    pub arbiter: Signer<'info>,
    #[account(has_one = arbiter, has_one = mint)]
    pub mandate: Account<'info, Mandate>,
    #[account(mut, seeds = [b"escrow", mandate.key().as_ref(), &order_id.to_le_bytes()], bump = escrow.bump)]
    pub escrow: Account<'info, Escrow>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = escrow)]
    pub escrow_token: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, constraint = merchant_token.owner == escrow.merchant @ VaultError::MerchantNotAllowed)]
    pub merchant_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Revoke<'info> {
    pub owner: Signer<'info>,
    #[account(mut, has_one = owner)]
    pub mandate: Account<'info, Mandate>,
}

// names match ProgramError in @zekari/shared
#[error_code]
pub enum VaultError {
    #[msg("merchant is not in the mandate")]
    MerchantNotAllowed,
    #[msg("category is not in the mandate")]
    CategoryNotAllowed,
    #[msg("amount is over the per-purchase limit")]
    OverPerTxLimit,
    #[msg("amount is over the remaining budget")]
    OverTotalLimit,
    #[msg("amount is above the approval threshold, the owner must sign")]
    NeedsApproval,
    #[msg("mandate has expired")]
    MandateExpired,
    #[msg("mandate was revoked")]
    Revoked,
    #[msg("escrow is in the wrong state for this")]
    WrongState,
    #[msg("refund window or ship deadline doesn't allow this yet")]
    WindowClosed,
}
