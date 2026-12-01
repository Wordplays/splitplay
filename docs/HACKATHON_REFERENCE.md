# SplitPay — Hackathon Reference (Aevum Builder Challenge #1)

## Challenge summary

Free online hackathon by QDay.io. Ship a practical **stablecoin payment app** on the **Aevum testnet** using **tUSD8**, end-to-end: smart contract + interface/script + verified source + short demo. Prize: $1,500 USDT ($800/$500/$200) + fast track to mainnet builder program.

## Key dates (HKT)

- **Nov 16, 14:00** — registration opens, starter kit released
- **Nov 16 – Dec 11** — build window (all code must be written here)
- **Dec 11, 16:00** — submissions close (firm)
- **Dec 12–14** — judging
- **Dec 15, 14:00** — Demo Day (top 5 present, winners announced)

## Submission requirements

1. Public GitHub repo (clean code)
2. Evidence of QDay/Aevum integration (contracts, ERC-8004, QDay dapps)
3. Live demo, prototype interface, or packaged Docker image
4. Project documentation (problem, architecture, workflows, tech stack)
5. 3–5 min video pitch (top 5 only)

## Judging criteria (7)

1. **UX & presentation** — intuitive onboarding, mobile-responsive, plain-language errors, compelling pitch
2. **Demo clarity** — reliable end-to-end run, visible tx hashes, explorer links, verifiable state
3. **Documentation** — turnkey README: architecture flowcharts, env specs, testnet addresses, repro steps; integration depth
4. **Innovation** — non-derivative approach; creative agentic mechanics (autonomous agents, agentic payment primitives)
5. **Technical quality & platform integration** — native tooling: smart accounts, scoped session keys, spending limits, identity primitives (ERC-8004); tested, resilient code
6. **Real-world utility** — well-defined audience, merchant/agent workflow fit, viable business model & roadmap
7. **Safety, trust & controls** — least privilege, session expiration, spend caps, instant revocation, on-chain audit trails, prompt-injection resistance

## Aevum Testnet facts (verified from qday.io/build)

- Chain ID **44005** (0xABE5)
- RPC: `https://rpc-test.qday.info` · WS: `wss://rpc-test.qday.info`
- Explorer: https://explorer-test.qday.info · Currency: tQDAY (18 decimals)
- Faucet: https://faucet.qday.info (5 tQDAY / 24h per address)
- Tools that "work today": Foundry, Hardhat, Remix, MetaMask, ethers.js, viem, wagmi
- **Live payment layer (Phase 1.5):** x402 facilitator, stablecoin paymaster (gas in stablecoin for ERC-4337 wallets), smart accounts (ERC-4337), agent wallets (session-scoped, spending limits, time-bounded)
- QDay SDKs: coming soon — use standard EVM tooling now
- Stack hint: Polygon CDK-based modular architecture

## Rules & eligibility

- Solo or teams of 2–4
- All code developed during the build window
- Contracts must run on Aevum testnet with test tokens only (no tokens issued/promised)
- No malicious code, no attacks on platform/participants
- Deadline firm; prizes subject to eligibility checks

## Ecosystem notes

- **tUSD8** = testnet stablecoin (USD8 ecosystem stablecoin on mainnet; obtainable via QDay Bridge on mainnet). Testnet address: TBD from starter kit.
- **ERC-8004**: identity/trust standard for AI agents — mentioned in challenge rules; consider for agent identity in SplitPay.
- **QDay roadmap:** mainnet Q1 2027; native post-quantum signing phases 2027.
- Starter kit + support: hackathon Discord https://discord.gg/bYPhjmrSfK

## Official links

- Site https://qday.io · Build https://qday.io/build
- Whitepaper https://community.qday.io/guide/qday-whitepaper.html
- GitHub https://github.com/qday-io
- User docs https://wiki.qday.io/guide/intro · Technical docs https://wiki.qday.info/Knowledge/category/technical-documentation
- Contracts reference https://wiki.qday.info/Knowledge/reference/contracts
- X https://x.com/QDayOfficial · Telegram https://t.me/qday_official_group
