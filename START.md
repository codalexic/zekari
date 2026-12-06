# დაწყება: Alex, Gigi, Khatia

ერთხელ გააკეთე ქვემოთ მოცემული, მერე Claude Code-ს უთხარი **„დაიწყე“**. დანარჩენს აგენტი თვითონ აკეთებს: იღებს შემდეგ დავალებას, აკეთებს, ტვირთავს GitHub-ზე, ხურავს issue-ს და გადადის მომდევნოზე.

| ვინ | როლი | დავალებები |
|---|---|---|
| Alex | P1: gateway-ის ბირთვი | `tasks/p1-gateway.md` · [issues](https://github.com/codalexic/zekari/issues?q=is%3Aopen+label%3Aalex) |
| Gigi | P2: web და აგენტი | `tasks/p2-web.md` · [issues](https://github.com/codalexic/zekari/issues?q=is%3Aopen+label%3Agigi) |
| Khatia | P3: მაღაზიები, სერვისები, ბლოკჩეინი | `tasks/p3-services-chain.md` · [issues](https://github.com/codalexic/zekari/issues?q=is%3Aopen+label%3Akhatia) |

> რეპოს სახელი შეიცვალა: `probo` → `zekari`. თუ უკვე დააკლონე, ერთხელ გაუშვი: `git remote set-url origin https://github.com/codalexic/zekari.git`

## 1. ერთჯერადი მომზადება

PowerShell-ში ბრძანებები **სათითაოდ** გაუშვი (`&&` Windows PowerShell-ში არ მუშაობს):

```
git clone https://github.com/codalexic/zekari.git
cd zekari
npm i -g pnpm@10.23.0
pnpm i
cp .env.example .env
gh auth login
```

`.env`-ში `ANTHROPIC_API_KEY` ჩაწერე (გუნდიდან მიიღე, პირადად, არა GitHub-ში).

მერე შექმენი `CLAUDE.local.md`, რომ აგენტმა იცოდეს, ვისთვის მუშაობს. **მხოლოდ შენი ხაზი გაუშვი** (PowerShell; Mac-ზე `echo "..." > CLAUDE.local.md`):

```
"I am P1 (Alex). My tasks: tasks/p1-gateway.md. My label: alex" | Out-File -Encoding utf8 CLAUDE.local.md
"I am P2 (Gigi). My tasks: tasks/p2-web.md. My label: gigi" | Out-File -Encoding utf8 CLAUDE.local.md
"I am P3 (Khatia). My tasks: tasks/p3-services-chain.md. My label: khatia" | Out-File -Encoding utf8 CLAUDE.local.md
```

შეამოწმე: `pnpm dev` უნდა გაეშვას (gateway :4000, merchants :4100).

## 2. დაწყება

გახსენი Claude Code `zekari` საქაღალდეში და უთხარი:

> დაიწყე

თუ აგენტი ჰკითხავს, ვინ ხარ, უთხარი: „მე ვარ P2 (Gigi)“ და ა.შ.

## 3. რა ხდება მერე (ავტომატურად)

ყოველ დავალებაზე აგენტი:

1. იღებს შემდეგ ღია issue-ს თავისი task ფაილიდან და issue-ზე წერს „started“;
2. ქმნის ბრენჩს (`gigi/17-agent-route`), აკეთებს, ამოწმებს;
3. ტვირთავს GitHub-ზე და ხსნის PR-ს `Closes #N`-ით;
4. CI მწვანე რომ გახდება, თვითონ ამერჯებს. Issue იხურება და checkbox ინიშნება;
5. გადადის შემდეგზე.

**შენ** გკითხავს მხოლოდ მაშინ, როცა: საერთო კონტრაქტი (`packages/shared`) ან ვინმე სხვის ფაილი იცვლება (ამ PR-ს შენ ამერჯებ), გეგმაში რამე გადაწყვეტილება არ წერია, ან ბლოკერია. Gate-ის დასრულებისას ერთი ხაზით გეტყვის.

**თუ დავალებას წინაპირობა აქვს** (მაგ. Khatia-ს #30 Alex-ის #3-ს ელოდება), აგენტი არ დაიწყებს და გეტყვის: „Alex-მა ჯერ #3 უნდა დაასრულოს, უთხარი და მერე დავიწყებ“. ამას GitHub-ზეც დაწერს შესაბამის issue-ზე. იქამდე სხვა თავისუფალ დავალებას აიღებს. **შენ ეს მესიჯი გადაეცი იმ ადამიანს.** როცა შენი აგენტი ისეთ დავალებას დაამერჯებს, რომელსაც სხვები ელოდებიან, ისიც გეტყვის: „#3 დამერჯდა, Khatia-ს შეუძლია #30-ის დაწყება“.

## 4. სად ჩანს პროგრესი

- **Gate-ების პროგრესის ზოლი:** https://github.com/codalexic/zekari/milestones
- **ვინ რას აკეთებს ახლა:** https://github.com/codalexic/zekari/pulls
- **ჩემი დარჩენილი დავალებები:** იხ. ცხრილი ზემოთ
- **ვინმეს რამე სჭირდება ჩემგან:** https://github.com/codalexic/zekari/issues?q=is%3Aopen+label%3Aneeds

## 5. რიგითობა და დამოკიდებულებები

- **Alex** პირველ საათში ამერჯებს #3-ს (vault + state). Khatia-ს Gate 1-ის ნახევარი ამას ელოდება.
- **Khatia** იწყებს #28-ით და #29-ით, რომლებსაც Alex არ სჭირდება.
- **Gigi** იწყებს #16-ით და #17-ით. search და checkout უკვე მუშაობს, ასე რომ აგენტს მაშინვე გამოსცდის.
- Gate 1-ის ბოლოს სამივე ერთად უშვებთ დემოს ბრაუზერში (PLAN.md §6).
