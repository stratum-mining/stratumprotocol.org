---
title: "OCEAN Joins the Stratum V2 Working Group and Brings SV2 Support to DATUM Gateway"
description: "OCEAN joins the Stratum V2 Working Group, releases a technical preview of Stratum V2 (SV2) support in DATUM Gateway, and contributes C bindings (sv2-ffi) to the Stratum Reference Implementation."
date: "2026-12-09"
authors:
  - Pavlenex
tags:
  - Stratum V2
  - Working Group
  - Community
---

![OCEAN x Stratum V2](/assets/images/blog/ocean-sv2-featured.png)

We are excited to welcome [OCEAN](https://ocean.xyz) to the Stratum V2 [Working Group](https://stratumprotocol.org/blog/new-members/).

Alongside joining the Working Group, OCEAN has released a technical preview of Stratum V2 support in DATUM Gateway, led by engineer [Vincenzo Palazzo](https://github.com/vincenzopalazzo). Through this work, OCEAN contributed C bindings ([sv2-ffi](https://github.com/stratum-mining/sv2-ffi)) back to the Stratum Reference Implementation (SRI) so projects across the industry can integrate SRI from C, and separately built a C implementation useful for testing and interoperability-checking against the reference implementation.

Miners running native Stratum V2 firmware can now point their hardware directly at their own DATUM Gateway over an encrypted, authenticated SV2 connection while continuing to build their own block templates with DATUM and mine on OCEAN Pool.

This preview covers the Stratum V2 Mining Protocol between the miner and DATUM Gateway. Looking ahead, OCEAN is working on a hosted Stratum V2 pool endpoint and is open to exploring additional features, including Job Declaration, based on feedback from miners.

To get started, check [OCEAN’s documentation](https://ocean.xyz/docs/datum-setup).

![Stratum V2 Working Group members including OCEAN](/assets/images/blog/ocean-working-group-members.jpg)

OCEAN joins ANTPOOL, Block, Braiins, DMND, F2Pool, Foundry, MARA Foundation, mempool.space, SpiderPool, Spiral, 256 Foundation, and the open-source community in the Stratum V2 Working Group. Together, we maintain an open, vendor-neutral mining standard as a public good, working to accelerate adoption, make mining more efficient and decentralized, and help miners of all sizes protect their operations in an era of AI-assisted attacks.

As Stratum V2 moves toward broader adoption, continued collaboration will be key. The Working Group remains open to participants across the ecosystem, and we invite adopters to join us.
