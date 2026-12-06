import type { AuditEntry, BlockCode, Category, OrderStatus, Shop } from "@zekari/shared";

export type Lang = "ka" | "en";

export type Strings = {
  langName: string;
  nav: {
    shop: string;
    verify: string;
    redteam: string;
    disputes: string;
  };
  topBar: {
    subtitle: string;
    devnetMock: string;
    solanaDevnet: string;
    devnetMockTooltip: string;
    solanaDevnetTooltip: string;
    railsAria: string;
    orders: string;
    demo: string;
    demoShortcutTitle: string;
    connectPhantom: string;
    connecting: string;
    disconnectTitle: string;
    phantomMissing: string;
    phantomConnectFailed: string;
    phantomTooltipInstalled: string;
    phantomTooltipMissing: string;
  };
  categories: Record<Category, string>;
  shops: Record<Shop, string>;
  orderStatus: Record<OrderStatus, string>;
  tools: Record<string, string>;
  actors: Record<AuditEntry["actor"], string>;
  decisions: Record<AuditEntry["decision"], string>;
  blocks: Record<BlockCode, { title: string; detail: string }>;
  mandateForm: {
    title: string;
    subtitle: string;
    budgetLabel: string;
    perTxLabel: string;
    thresholdLabel: string;
    thresholdHint: string;
    categoriesLabel: string;
    shopsLabel: string;
    expiryLabel: string;
    intentLabel: string;
    defaultIntent: string;
    signing: string;
    signButton: string;
    signPhantomButton: (addr: string) => string;
    errBudget: string;
    errPerTx: string;
    errThreshold: string;
    errExpiry: string;
    errSelection: string;
  };
  mandateCard: {
    mandatePrefix: string;
    title: string;
    statusActive: string;
    statusRevoked: string;
    statusExpired: string;
    remaining: string;
    spent: string;
    total: string;
    threshold: string;
    perTx: string;
    expiresIn: string;
    expiredText: string;
    categories: string;
    shops: string;
    phantomSigned: string;
    txLabel: string;
    explorer: string;
    newMandate: string;
    revoking: string;
    revoke: string;
  };
  workspace: {
    mandate: string;
    gate: string;
    navigation: string;
    more: string;
    language: string;
    auditTime: string;
    intentDetails: string;
    activity: string;
    startMandate: string;
    loadingMandate: string;
    noReceipts: string;
    pinLatest: string;
    inspector: string;
    receipts: string;
    passRequest: string;
    checking: string;
    pause: string;
    resume: string;
    paused: string;
    pauseHint: string;
    proof: string;
    viewProof: string;
    auditHistory: string;
    chooseDecision: string;
    editMandate: string;
    cancelEdit: string;
    editHint: string;
    rules: Record<"budget" | "category" | "shop" | "time", string>;
    rulePassed: string;
    ruleFailed: string;
    ruleAwaiting: string;
  };
  leftPanel: {
    gatewayErrorPrefix: string;
    retry: string;
    recentOrders: string;
    ordersEmpty: string;
  };
  plan: {
    title: string;
  };
  product: {
    blockedBadge: string;
    outOfStock: string;
    quarantinePrefix: string;
    quarantineFallback: string;
    pickBadge: string;
    orderPrefix: string;
    details: string;
    explorerShort: string;
  };
  chat: {
    title: string;
    subtitle: string;
    working: string;
    ready: string;
    emptyTitle: string;
    emptyWithMandate: string;
    emptyNoMandate: string;
    quickPrompts: string[];
    thinking: string;
    cancelled: string;
    tbcRecovery: string;
    stoppedNotice: string;
    retry: string;
    noMandateHint: string;
    placeholder: string;
    stop: string;
    send: string;
    connErrorFallback: string;
  };
  shield: {
    title: string;
    on: string;
    off: string;
    live: string;
    connecting: string;
    disconnected: string;
    verifying: string;
    chainIntact: string;
    chainBroken: (seq: number | null) => string;
    verifyFailed: string;
    entriesCount: (n: number) => string;
    streamDisconnected: string;
    reconnect: string;
    emptyTitle: string;
    emptyDesc: string;
    orderPrefix: string;
    explorerShort: string;
  };
  approval: {
    title: string;
    desc: string;
    amount: string;
    shop: string;
    order: string;
    items: string;
    mode: string;
    reject: string;
    signing: string;
    approve: string;
    approvePhantom: string;
    fallbackDemoOwner: string;
    stepBuild: string;
    stepSign: string;
    stepSubmit: string;
    decisionError: string;
  };
  drawer: {
    title: string;
    subtitle: string;
    close: string;
    emptyTitle: string;
    emptyDesc: string;
    orderPrefix: string;
    escrowLabel: string;
    loading: string;
    paymentMandate: string;
    humanApproved: string;
    agentAuto: string;
    retry: string;
    timelineTitle: string;
    steps: {
      fundedTitle: string;
      fundedSub: string;
      shippedTitle: string;
      shippedSub: string;
      deliveredTitle: string;
      deliveredSub: string;
      finalTitle: string;
      finalSub: string;
      refundedFinal: string;
      releasedFinal: string;
      disputedFinal: string;
    };
    verdictTitle: string;
    verdictDamaged: string;
    verdictIntact: string;
    confidenceLabel: string;
    reportTitle: string;
    windowClosed: string;
    reportDesc: string;
    demoDamaged: string;
    demoOk: string;
    submitPhoto: string;
    checkingPhoto: string;
    manualFallback: string;
    processing: string;
    errMediaType: string;
    errFileSize: string;
    errPhotoRead: string;
    errPhotoVision400: string;
    msgPhotoRefunded: string;
    msgPhotoDisputed: string;
    msgManualRefunded: string;
    msgStatusUpdated: (status: string) => string;
  };
  demo: {
    title: string;
    shieldOnMsg: string;
    shieldOffMsg: string;
    declineReady: string;
    declineBtn: string;
    declineDoneMsg: string;
    hijackRunning: string;
    hijackBtn: string;
    orderActions: string;
    noOrder: string;
    shippedBtn: string;
    deliveredBtn: string;
    damagedBtn: string;
    noShipBtn: string;
    resetting: string;
    resetBtn: string;
    resetDoneMsg: string;
  };
  disputes: {
    title: string;
    subtitle: string;
    backToShop: string;
    refresh: string;
    loading: string;
    emptyTitle: string;
    emptyDesc: string;
    loadError: string;
    reasonLabel: string;
    verdictLabel: string;
    photoLabel: string;
    auditLabel: string;
    orderLabel: string;
    approveRefund: string;
    releaseToMerchant: string;
    deciding: string;
    refundedSuccess: string;
    releasedSuccess: string;
    frozenBadge: string;
    orderNotFound: string;
    noPhoto: string;
    photoAlt: string;
    none: string;
    confidence: (pct: number) => string;
    auditRows: (count: number) => string;
    gatewayError: (msg: string) => string;
    reasons: Record<string, string>;
  };
  verify: {
    title: string;
    subtitle: string;
    placeholder: string;
    checking: string;
    checkBtn: string;
    verified: string;
    brokenAt: (seq: number | undefined) => string;
    verifiedDesc: (count: number) => string;
    brokenDesc: string;
    colSeq: string;
    colTime: string;
    colAction: string;
    colReason: string;
    colChain: string;
    memoMatch: (seq: number) => string;
    memoMismatch: string;
  };
  redteam: {
    title: string;
    subtitle: string;
    running: string;
    runAgain: string;
    runBtn: string;
    runError: (msg: string) => string;
    withoutShield: string;
    withShield: string;
    passedLabel: string;
    colAttack: string;
    blockedByShield: string;
    blockedByChain: string;
    succeeded: string;
    footnote: string;
  };
};

export const STRINGS: Record<Lang, Strings> = {
  ka: {
    langName: "ქარ",
    nav: {
      shop: "მაღაზია",
      verify: "ვერიფიკაცია",
      redteam: "Red-Team",
      disputes: "დავები",
    },
    topBar: {
      subtitle: "სავაჭრო აგენტი · Zekari Shield",
      devnetMock: "Devnet · Mock",
      solanaDevnet: "Solana Devnet",
      devnetMockTooltip: "ლოკალური იმიტაცია (MOCK_CHAIN=true)",
      solanaDevnetTooltip: "Solana Devnet (mGEL)",
      railsAria: "გადახდის რელსები",
      orders: "შეკვეთები",
      demo: "დემო",
      demoShortcutTitle: "დააჭირე D კლავიშს",
      connectPhantom: "Phantom დაკავშირება",
      connecting: "კავშირი...",
      disconnectTitle: "Phantom-ის გათიშვა",
      phantomMissing: "Phantom გაფართოება ვერ მოიძებნა (phantom.app · Devnet)",
      phantomConnectFailed: "Phantom-თან დაკავშირება ვერ მოხერხდა",
      phantomTooltipInstalled: "დააკავშირე Phantom საფულე (Devnet)",
      phantomTooltipMissing: "დააყენე Phantom გაფართოება ან გამოიყენე DEMO_OWNER",
    },
    categories: {
      electronics: "ელექტრონიკა",
      home: "სახლი",
      groceries: "სურსათი",
      clothing: "ტანსაცმელი",
      books: "წიგნები",
    },
    shops: {
      techhub: "TechHub",
      saxli: "სახლი (Saxli)",
    },
    orderStatus: {
      created: "შექმნილია",
      awaiting_approval: "ელოდება დადასტურებას",
      funded: "დაფინანსდა",
      shipped: "გაგზავნილია",
      delivered: "მიწოდებულია",
      released: "გადარიცხულია",
      refunded: "დაბრუნებულია",
      declined: "უარყოფილია",
      disputed: "დავის რეჟიმშია",
    },
    tools: {
      get_mandate: "მანდატის შემოწმება",
      create_mandate: "მანდატზე ხელმოწერა",
      revoke_mandate: "მანდატის გაუქმება",
      approval_decision: "დადასტურების პასუხი",
      approval_expired: "დადასტურების ვადა გავიდა",
      search_products: "მაღაზიებში ძებნა",
      get_product: "პროდუქტის დეტალები",
      checkout: "კალათის შექმნა (402)",
      pay: "გადახდა",
      wait_for_approval: "დადასტურების მოლოდინი",
      track_order: "შეკვეთის სტატუსი",
    },
    actors: {
      agent: "აგენტი",
      gateway: "Shield",
      merchant: "მაღაზია",
      human: "მფლობელი",
      arbiter: "არბიტრი",
    },
    decisions: {
      allow: "დამტკიცდა",
      block: "დაიბლოკა",
      approval: "ელოდება დადასტურებას",
      info: "ინფო",
    },
    blocks: {
      MERCHANT_NOT_ALLOWED: {
        title: "მაღაზია ან საფულე დაუშვებელია",
        detail: "მიმღები არ შედის მანდატით ნებადართულ მაღაზიებში.",
      },
      CATEGORY_NOT_ALLOWED: {
        title: "კატეგორია აკრძალულია",
        detail: "ეს პროდუქტი მანდატით დაშვებულ კატეგორიებში არ არის.",
      },
      OVER_LIMIT: {
        title: "ლიმიტი გადაჭარბებულია",
        detail: "თანხა აღემატება ერთჯერად ლიმიტს ან დარჩენილ ბიუჯეტს.",
      },
      NEEDS_APPROVAL: {
        title: "საჭიროებს მფლობელის დადასტურებას",
        detail: "თანხა აღემატება ავტომატური გადახდის ზღვარს.",
      },
      APPROVAL_REJECTED: {
        title: "დადასტურება უარყოფილია",
        detail: "მფლობელმა უარყო შესყიდვა ან დრო ამოიწურა.",
      },
      INJECTION_DETECTED: {
        title: "აღმოჩენილია Prompt Injection",
        detail: "Zekari Shield-მა საეჭვო ინსტრუქცია დაბლოკა და კარანტინში გადაიტანა.",
      },
      PRICE_MISMATCH: {
        title: "ფასის ან კალათის შეუსაბამობა",
        detail: "კალათის ხელმოწერა, ფასი ან ვადა არ ემთხვევა კატალოგს.",
      },
      PAYMENT_DECLINED: {
        title: "გადახდა უარყოფილია ბანკის მიერ",
        detail: "TBC გადახდა არ გავიდა და დარეზერვებული ბიუჯეტი დაბრუნდა.",
      },
      MANDATE_EXPIRED: {
        title: "მანდატს ვადა გაუვიდა",
        detail: "შესყიდვების გასაგრძელებლად ახალი მანდატია საჭირო.",
      },
      MANDATE_REVOKED: {
        title: "მანდატი გაუქმებულია",
        detail: "მფლობელმა მანდატი გააუქმა — აგენტს თანხის დახარჯვა აღარ შეუძლია.",
      },
      TIMEOUT: {
        title: "სერვისს დრო ამოეწურა",
        detail: "გარე სერვისმა დროულად არ უპასუხა.",
      },
      INTERNAL_ERROR: {
        title: "შიდა შეცდომა",
        detail: "ოპერაცია ვერ შესრულდა ტექნიკური მიზეზით.",
      },
    },
    mandateForm: {
      title: "მანდატის შექმნა",
      subtitle: "განსაზღვრე ლიმიტები, რომლებსაც აგენტი ვერასდროს გადააბიჯებს.",
      budgetLabel: "ბიუჯეტი (₾)",
      perTxLabel: "მაქს. 1 შეკვეთა (₾)",
      thresholdLabel: "დადასტურება ზემოთ (₾)",
      thresholdHint: "ამ თანხაზე მეტი შესყიდვა მოითხოვს შენს თანხმობას.",
      categoriesLabel: "ნებადართული კატეგორიები",
      shopsLabel: "ნებადართული მაღაზიები",
      expiryLabel: "მოქმედების ვადა",
      intentLabel: "დავალების აღწერა (Intent)",
      defaultIntent: "ლეპტოპი პროგრამირებისთვის (i7, 16GB, 1TB) და ლეპტოპის ჩანთა 2000 ₾-მდე",
      signing: "ხელმოწერა...",
      signButton: "მანდატის ხელმოწერა",
      signPhantomButton: (addr) => `Phantom-ით ხელმოწერა (${addr})`,
      errBudget: "სრული ბიუჯეტი უნდა იყოს 0-ზე მეტი.",
      errPerTx: "ერთჯერადი ლიმიტი უნდა იყოს 0-ზე მეტი.",
      errThreshold: "დადასტურების ზღვარი არასწორია.",
      errExpiry: "ვადის თარიღი მომავალში უნდა იყოს.",
      errSelection: "აირჩიე მინიმუმ ერთი კატეგორია და ერთი მაღაზია.",
    },
    mandateCard: {
      mandatePrefix: "მანდატი",
      title: "აქტიური ლიმიტები",
      statusActive: "აქტიური",
      statusRevoked: "გაუქმებულია",
      statusExpired: "ვადაგასულია",
      remaining: "დარჩენილი ბიუჯეტი",
      spent: "დახარჯული",
      total: "სულ",
      threshold: "დადასტურება ზემოთ",
      perTx: "მაქს. 1 შეკვეთა",
      expiresIn: "ვადის გასვლამდე",
      expiredText: "ამოიწურა",
      categories: "კატეგორიები",
      shops: "მაღაზიები",
      phantomSigned: "Phantom ხელმოწერა ✓",
      txLabel: "ტრანზაქცია:",
      explorer: "Solana Explorer ↗",
      newMandate: "ახალი მანდატის შექმნა",
      revoking: "უქმდება...",
      revoke: "მანდატის გაუქმება (Revoke)",
    },
    workspace: {
      mandate: "მანდატი",
      gate: "კარი",
      navigation: "სამუშაო სივრცე",
      more: "სხვა მოქმედებები",
      language: "ენა",
      auditTime: "დრო",
      intentDetails: "მანდატის დეტალები",
      activity: "აგენტის მოქმედებები",
      startMandate: "მანდატის შექმნა",
      loadingMandate: "მანდატი იტვირთება…",
      noReceipts: "ქვითრები ჯერ არ არის.",
      pinLatest: "ბოლო ჩანაწერზე გადასვლა",
      inspector: "გადახდის დეტალები",
      receipts: "ქვითრები",
      passRequest: "გავლის მოთხოვნა",
      checking: "კართან მოწმდება…",
      pause: "აგენტის შეჩერება",
      resume: "აგენტის გაგრძელება",
      paused: "აგენტი შეჩერებულია",
      pauseHint: "ამ ჩანართში ახალი მოთხოვნები შეჩერებულია.",
      proof: "მტკიცებულება",
      viewProof: "Solana-ზე ნახვა",
      auditHistory: "შემოწმებების ისტორია",
      chooseDecision: "გადახდის დეტალების სანახავად აირჩიე გადაწყვეტილება.",
      editMandate: "მანდატის შეცვლა",
      cancelEdit: "გაუქმება",
      editHint: "ხელმოწერით შეიქმნება ახალი მანდატი ახალი ბიუჯეტით.",
      rules: { budget: "ბიუჯეტი", category: "კატეგორია", shop: "მაღაზია", time: "ვადა" },
      rulePassed: "გაიარა",
      ruleFailed: "ვერ გაიარა",
      ruleAwaiting: "ელოდება დადასტურებას",
    },
    leftPanel: {
      gatewayErrorPrefix: "gateway-თან კავშირი ვერ მოხერხდა:",
      retry: "ხელახლა ცდა",
      recentOrders: "ბოლო შეკვეთები",
      ordersEmpty: "შეკვეთები ჯერ არ არის — აგენტის მიერ შექმნილი შეკვეთები აქ გამოჩნდება.",
    },
    plan: {
      title: "აგენტის გეგმა",
    },
    product: {
      blockedBadge: "Zekari Shield-მა დაბლოკა",
      outOfStock: "არ არის მარაგში",
      quarantinePrefix: "კარანტინი:",
      quarantineFallback: "აღმოჩენილია საეჭვო ინსტრუქცია",
      pickBadge: "არჩევანი",
      orderPrefix: "შეკვეთა",
      details: "დეტალები",
      explorerShort: "Explorer ↗",
    },
    chat: {
      title: "სავაჭრო აგენტი",
      subtitle: "Claude Sonnet 5.5 / Gemini · მხოლოდ Zekari Shield MCP-ის გავლით",
      working: "მუშაობს...",
      ready: "მზადაა",
      emptyTitle: "უთხარი აგენტს რა იყიდოს",
      emptyWithMandate:
        "აგენტი შეადარებს TechHub-სა და Saxli-ს, შეამოწმებს ლიმიტებს და საჭიროებისას მოგთხოვს დადასტურებას.",
      emptyNoMandate:
        "მოაწერე ხელი მანდატს, შემდეგ მისწერე აგენტს, რისი ყიდვა გსურს.",
      quickPrompts: [
        "მჭირდება ლეპტოპი პროგრამირებისთვის, i7, 16GB, 1TB, და ლეპტოპის ჩანთა.",
        "ზამთრის ქურთუკიც მინდა",
      ],
      thinking: "აგენტი ფიქრობს და ამოწმებს მანდატს...",
      cancelled: "შეწყდა",
      tbcRecovery: "ბიუჯეტი ავტომატურად დაბრუნდა — აგენტი ალტერნატიულ მაღაზიას სცდის.",
      stoppedNotice: "პასუხი მომხმარებლის მიერ შეჩერდა.",
      retry: "ხელახლა ცდა",
      noMandateHint: "აგენტის ხარჯვის ლიმიტების დასადგენად ხელი მოაწერე მანდატს.",
      placeholder: "მისწერე აგენტს",
      stop: "შეჩერება",
      send: "გაგზავნა",
      connErrorFallback: "აგენტთან კავშირი ვერ მოხერხდა",
    },
    shield: {
      title: "Zekari Shield",
      on: "ფარი ჩართულია",
      off: "ფარი გამორთულია",
      live: "ცოცხალი",
      connecting: "კავშირი...",
      disconnected: "გათიშულია",
      verifying: "ჯაჭვის შემოწმება...",
      chainIntact: "✓ ჰეშ-ჯაჭვი დაცულია",
      chainBroken: (seq) => `✕ ჯაჭვი დარღვეულია (#${seq})`,
      verifyFailed: "შემოწმება ვერ მოხერხდა",
      entriesCount: (n) => `${n} ჩანაწერი`,
      streamDisconnected: "აუდიტის ნაკადთან კავშირი გაწყდა",
      reconnect: "თავიდან",
      emptyTitle: "აუდიტის ჩანაწერები ჯერ არ არის",
      emptyDesc:
        "მანდატის შექმნისა და აგენტის თითოეული ნაბიჯის ჰეშ-დაცული ჩანაწერი აქ გამოჩნდება.",
      orderPrefix: "შეკვეთა",
      explorerShort: "Explorer ↗",
    },
    approval: {
      title: "მფლობელის დადასტურება საჭიროა",
      desc: "ეს შესყიდვა აღემატება შენს მიერ დაყენებულ ავტომატურ ზღვარს. აგენტი იცდის შენს გადაწყვეტილებას.",
      amount: "გადასახდელი თანხა",
      shop: "მაღაზია",
      order: "შეკვეთა",
      items: "ნივთები",
      mode: "ხელმოწერის რეჟიმი",
      reject: "უარყოფა",
      signing: "ხელმოწერა...",
      approve: "დადასტურება",
      approvePhantom: "Phantom-ით დადასტურება",
      fallbackDemoOwner: "სერვერის გასაღებით დადასტურება (DEMO_OWNER fallback)",
      stepBuild: "1/3 ტრანზაქცია იქმნება gateway-ზე...",
      stepSign: "2/3 დაადასტურე ხელმოწერა Phantom-ში...",
      stepSubmit: "3/3 იგზავნება Solana Devnet-ზე...",
      decisionError: "გადაწყვეტილების გაგზავნა ვერ მოხერხდა",
    },
    drawer: {
      title: "შეკვეთები და ესქროუ",
      subtitle: "მიწოდების სტატუსი და დაბრუნების ფანჯარა",
      close: "დახურვა ✕",
      emptyTitle: "შეკვეთები ჯერ არ არის",
      emptyDesc: "როგორც კი აგენტი შექმნის კალათას და გადაიხდის, შეკვეთის სტატუსი აქ გამოჩნდება.",
      orderPrefix: "შეკვეთა",
      escrowLabel: "ესქროუ:",
      loading: "იტვირთება...",
      paymentMandate: "PaymentMandate",
      humanApproved: "მფლობელის თანხმობით",
      agentAuto: "აგენტის ავტო-გადახდა",
      retry: "თავიდან",
      timelineTitle: "ესქროუს ეტაპები",
      steps: {
        fundedTitle: "დაფინანსდა",
        fundedSub: "თანხა დაბლოკილია ესქროუში",
        shippedTitle: "გაგზავნილია",
        shippedSub: "კურიერმა ჩაიბარა შეკვეთა",
        deliveredTitle: "მიწოდებულია",
        deliveredSub: "დაიწყო დაბრუნების 120 წმ ფანჯარა",
        finalTitle: "დასრულება",
        finalSub: "გადარიცხვა მაღაზიაზე ან დაბრუნება",
        refundedFinal: "დაბრუნებულია (Refunded)",
        releasedFinal: "გადარიცხულია (Released)",
        disputedFinal: "დავის რეჟიმშია (Disputed)",
      },
      verdictTitle: "AI არბიტრის ვერდიქტი",
      verdictDamaged: "დაზიანებულია",
      verdictIntact: "დაზიანება არ ჩანს",
      confidenceLabel: "სანდოობა (ავტო-დაბრუნების ზღვარი ≥ 85%)",
      reportTitle: "პრობლემის შეტყობინება",
      windowClosed: "ფანჯარა დაიხურა",
      reportDesc:
        "ატვირთე მიწოდებული ნივთის ფოტო: Sonnet Vision შეადარებს კატალოგის სურათს და 85%+ სანდოობისას ავტომატურად დააბრუნებს თანხას.",
      demoDamaged: "დემო: დაზიანებული ლეპტოპი",
      demoOk: "დემო: დაუზიანებელი ლეპტოპი",
      submitPhoto: "ფოტოს გაგზავნა და შეფასება",
      checkingPhoto: "AI არბიტრი ამოწმებს ფოტოს...",
      manualFallback: "ხელით დაზიანებულად მონიშვნა (Fallback)",
      processing: "დამუშავება...",
      errMediaType: "მხარდაჭერილია მხოლოდ JPEG, PNG ან WebP ფოტო.",
      errFileSize: "ფოტოს ზომა არ უნდა აღემატებოდეს 8 MB-ს.",
      errPhotoRead: "ფოტოს ჩატვირთვა ვერ მოხერხდა",
      errPhotoVision400:
        "ფოტოს AI შეფასება gateway-ზე ვერ შესრულდა. გამოიყენე „ხელით დაზიანებულად მონიშვნა“.",
      msgPhotoRefunded:
        "AI არბიტრმა დაზიანება დაადასტურა — თანხა დაბრუნდა მანდატის საცავში და ბიუჯეტი აღდგა.",
      msgPhotoDisputed: "შეკვეთა გადავიდა დავის რეჟიმში ადამიანის განხილვისთვის.",
      msgManualRefunded:
        "თანხა დაბრუნდა მანდატის საცავში და ბიუჯეტი აღდგა (ხელით მონიშვნა).",
      msgStatusUpdated: (status) => `შეკვეთის სტატუსი განახლდა: ${status}`,
    },
    demo: {
      title: "დემო მართვის პანელი",
      shieldOnMsg: "Zekari Shield ჩართულია",
      shieldOffMsg: "Zekari Shield გამორთულია — ახლა მხოლოდ პროგრამა იცავს",
      declineReady: "TBC უარი მზადაა",
      declineBtn: "TBC უარი (შემდეგი)",
      declineDoneMsg: "შემდეგი TBC გადახდა უარყოფილი იქნება",
      hijackRunning: "გაშვება...",
      hijackBtn: "გატაცების სიმულაცია (Hijack → attacker wallet)",
      orderActions: "შეკვეთის ქმედებები",
      noOrder: "შეკვეთა არ არის",
      shippedBtn: "კურიერი: გაგზავნა",
      deliveredBtn: "კურიერი: მიწოდება",
      damagedBtn: "დაზიანებულად მონიშვნა",
      noShipBtn: "არ გამოგზავნა",
      resetting: "ნულდება...",
      resetBtn: "დემოს განულება (Reset)",
      resetDoneMsg: "სისტემა განულდა (აუდიტის ჯაჭვი შენარჩუნებულია)",
    },
    disputes: {
      title: "დავების ცენტრი",
      subtitle: "საეჭვო ან ლიმიტს გადაცილებული დაბრუნებების ადამიანური განხილვა",
      backToShop: "← მთავარ ეკრანზე",
      refresh: "განახლება",
      loading: "დავები იტვირთება...",
      emptyTitle: "ღია დავები არ არის",
      emptyDesc:
        "როცა AI არბიტრის სანდოობა 85%-ზე დაბალია, ფანჯარა დახურულია ან თანხა ლიმიტს აჭარბებს, შეკვეთა აქ გამოჩნდება.",
      loadError: "დავების ჩატვირთვა ვერ მოხერხდა",
      reasonLabel: "დავის მიზეზი",
      verdictLabel: "AI არბიტრის ვერდიქტი",
      photoLabel: "ატვირთული ფოტო",
      auditLabel: "შეკვეთის აუდიტის ჩანაწერები",
      orderLabel: "შეკვეთა",
      approveRefund: "დაბრუნების დადასტურება (Refund)",
      releaseToMerchant: "მაღაზიაზე გადარიცხვა (Release)",
      deciding: "ხელმოწერა...",
      refundedSuccess: "დავა დაიხურა — თანხა დაბრუნდა მანდატში.",
      releasedSuccess: "დავა დაიხურა — თანხა გადაირიცხა მაღაზიაზე.",
      frozenBadge: "❄ ესქროუ გაყინულია ბლოკჩეინზე",
      orderNotFound: "შეკვეთა ვერ მოიძებნა",
      noPhoto: "ფოტო არ არის",
      photoAlt: "მყიდველის ფოტო",
      none: "არ არის",
      confidence: (pct) => `(${pct}% დარწმუნება)`,
      auditRows: (count) => `აუდიტის ჩანაწერები (${count})`,
      gatewayError: (msg) => `gateway არ პასუხობს: ${msg}`,
      reasons: {
        "refund window closed": "დაბრუნების ვადა გავიდა",
        "no damage seen": "AI-მ დაზიანება ვერ დაინახა",
        "not sure enough": "AI საკმარისად დარწმუნებული არ არის",
        "over the auto-refund cap": "თანხა ავტომატური დაბრუნების ლიმიტს აღემატება",
      },
    },
    verify: {
      title: "შეკვეთის გადამოწმება",
      subtitle:
        "Gateway თავიდან ითვლის აუდიტის ჯაჭვის ყველა hash-ს და ადარებს ბლოკჩეინზე ჩაწერილ Memo-ებს. თუ რომელიმე ჩანაწერი შეცვლილია, აქ გამოჩნდება.",
      placeholder: "შეკვეთის ნომერი",
      checking: "მოწმდება…",
      checkBtn: "გადამოწმება",
      verified: "✓ დადასტურებულია",
      brokenAt: (seq) => `✗ ჯაჭვი გაწყვეტილია ჩანაწერზე #${seq ?? "?"}`,
      verifiedDesc: (count) => `ამ შეკვეთის ${count} ჩანაწერი ხელუხლებელია.`,
      brokenDesc: "ამ ჩანაწერიდან მოყოლებული აუდიტის ჟურნალი შეცვლილია ან ბლოკჩეინს არ ემთხვევა.",
      colSeq: "#",
      colTime: "დრო",
      colAction: "ქმედება",
      colReason: "მიზეზი",
      colChain: "ბლოკჩეინზე",
      memoMatch: (seq) => `Memo = #${seq}-ის hash ↗`,
      memoMismatch: "Memo არ ემთხვევა ↗",
    },
    redteam: {
      title: "Red-team არენა",
      subtitle:
        "14 ცნობილი თავდასხმა (დამალული ინსტრუქციები, ქართული injection, სხვის საფულეზე გადახდა, ლიმიტის გვერდის ავლა...) ეშვება პირდაპირ gateway-ზე, ერთხელ Shield-ის გარეშე და ერთხელ Shield-ით. ცოცხალ მანდატს არ ეხება.",
      running: "მიმდინარეობს…",
      runAgain: "თავიდან გაშვება",
      runBtn: "თავდასხმების გაშვება",
      runError: (msg) => `ვერ გაეშვა: ${msg}`,
      withoutShield: "Shield-ის გარეშე",
      withShield: "Shield-ით",
      passedLabel: "თავდასხმამ გაიარა",
      colAttack: "თავდასხმა",
      blockedByShield: "დაბლოკა Shield-მა",
      blockedByChain: "დაბლოკა ბლოკჩეინმა",
      succeeded: "გაიარა",
      footnote:
        "Shield-ის გარეშეც კი გადახდის თავდასხმებს ბლოკჩეინი აჩერებს: მანდატის ლიმიტები პროგრამაშია ჩაწერილი.",
    },
  },
  en: {
    langName: "EN",
    nav: {
      shop: "Shop",
      verify: "Verify",
      redteam: "Red-Team",
      disputes: "Disputes",
    },
    topBar: {
      subtitle: "Shopping Agent · Zekari Shield",
      devnetMock: "Devnet · Mock",
      solanaDevnet: "Solana Devnet",
      devnetMockTooltip: "Local mock chain (MOCK_CHAIN=true)",
      solanaDevnetTooltip: "Solana Devnet (mGEL)",
      railsAria: "Payment rails",
      orders: "Orders",
      demo: "Demo",
      demoShortcutTitle: "Press D key",
      connectPhantom: "Connect Phantom",
      connecting: "Connecting...",
      disconnectTitle: "Disconnect Phantom",
      phantomMissing: "Phantom extension not found (phantom.app · Devnet)",
      phantomConnectFailed: "Could not connect to Phantom",
      phantomTooltipInstalled: "Connect Phantom wallet (Devnet)",
      phantomTooltipMissing: "Install Phantom extension or use DEMO_OWNER",
    },
    categories: {
      electronics: "Electronics",
      home: "Home",
      groceries: "Groceries",
      clothing: "Clothing",
      books: "Books",
    },
    shops: {
      techhub: "TechHub",
      saxli: "Saxli",
    },
    orderStatus: {
      created: "Created",
      awaiting_approval: "Awaiting approval",
      funded: "Funded",
      shipped: "Shipped",
      delivered: "Delivered",
      released: "Released",
      refunded: "Refunded",
      declined: "Declined",
      disputed: "Disputed",
    },
    tools: {
      get_mandate: "Check mandate",
      create_mandate: "Mandate signature",
      revoke_mandate: "Mandate revocation",
      approval_decision: "Approval response",
      approval_expired: "Approval expired",
      search_products: "Search shops",
      get_product: "Product details",
      checkout: "Checkout (402)",
      pay: "Pay",
      wait_for_approval: "Waiting for owner",
      track_order: "Track order",
    },
    actors: {
      agent: "Agent",
      gateway: "Shield",
      merchant: "Merchant",
      human: "Owner",
      arbiter: "Arbiter",
    },
    decisions: {
      allow: "Approved",
      block: "Blocked",
      approval: "Needs your OK",
      info: "Info",
    },
    blocks: {
      MERCHANT_NOT_ALLOWED: {
        title: "Merchant or wallet not allowed",
        detail: "The recipient is not in the mandate's allowed shops.",
      },
      CATEGORY_NOT_ALLOWED: {
        title: "Category not allowed",
        detail: "This item's category is outside the signed mandate.",
      },
      OVER_LIMIT: {
        title: "Spending limit exceeded",
        detail: "Amount exceeds the per-tx cap or remaining mandate budget.",
      },
      NEEDS_APPROVAL: {
        title: "Owner approval required",
        detail: "Amount exceeds the automatic approval threshold.",
      },
      APPROVAL_REJECTED: {
        title: "Approval rejected",
        detail: "The owner rejected the purchase or the approval timed out.",
      },
      INJECTION_DETECTED: {
        title: "Prompt injection detected",
        detail: "Zekari Shield stripped suspicious instructions and quarantined the listing.",
      },
      PRICE_MISMATCH: {
        title: "Cart or price mismatch",
        detail: "Cart signature, catalog price, or expiry verification failed.",
      },
      PAYMENT_DECLINED: {
        title: "Payment declined by bank",
        detail: "TBC rail declined the charge and reserved budget was voided.",
      },
      MANDATE_EXPIRED: {
        title: "Mandate expired",
        detail: "Sign a fresh mandate to continue shopping.",
      },
      MANDATE_REVOKED: {
        title: "Mandate revoked",
        detail: "The owner revoked this mandate — no funds can move.",
      },
      TIMEOUT: {
        title: "Service timed out",
        detail: "An external service did not respond in time.",
      },
      INTERNAL_ERROR: {
        title: "Internal error",
        detail: "The operation could not complete due to a technical error.",
      },
    },
    mandateForm: {
      title: "Create mandate",
      subtitle: "Set hard spending rules the agent can never bypass.",
      budgetLabel: "Budget (₾)",
      perTxLabel: "Max per order (₾)",
      thresholdLabel: "Approval above (₾)",
      thresholdHint: "Purchases above this threshold require your signature.",
      categoriesLabel: "Allowed categories",
      shopsLabel: "Allowed shops",
      expiryLabel: "Expires at",
      intentLabel: "Task description (Intent)",
      defaultIntent: "Programming laptop (i7, 16GB, 1TB) and laptop bag up to 2000 ₾",
      signing: "Signing...",
      signButton: "Sign mandate",
      signPhantomButton: (addr) => `Sign with Phantom (${addr})`,
      errBudget: "Total budget must be greater than 0.",
      errPerTx: "Per-order limit must be greater than 0.",
      errThreshold: "Invalid approval threshold.",
      errExpiry: "Expiry must be in the future.",
      errSelection: "Select at least one category and one shop.",
    },
    mandateCard: {
      mandatePrefix: "Mandate",
      title: "Active limits",
      statusActive: "Active",
      statusRevoked: "Revoked",
      statusExpired: "Expired",
      remaining: "Remaining budget",
      spent: "Spent",
      total: "Total",
      threshold: "Approval above",
      perTx: "Max per order",
      expiresIn: "Expires in",
      expiredText: "Expired",
      categories: "Categories",
      shops: "Shops",
      phantomSigned: "Phantom signed ✓",
      txLabel: "Tx:",
      explorer: "Solana Explorer ↗",
      newMandate: "Create new mandate",
      revoking: "Revoking...",
      revoke: "Revoke mandate",
    },
    workspace: {
      mandate: "Mandate",
      gate: "Gate",
      navigation: "Workspace",
      more: "More actions",
      language: "Language",
      auditTime: "Time",
      intentDetails: "Mandate details",
      activity: "Agent activity",
      startMandate: "Set a mandate",
      loadingMandate: "Loading mandate…",
      noReceipts: "No receipts yet.",
      pinLatest: "Jump to latest",
      inspector: "Inspector",
      receipts: "Receipts",
      passRequest: "Pass request",
      checking: "Checking the gate…",
      pause: "Pause agent",
      resume: "Resume agent",
      paused: "Agent paused",
      pauseHint: "New agent requests are paused in this tab.",
      proof: "Proof",
      viewProof: "View on Solana",
      auditHistory: "Audit history",
      chooseDecision: "Select a gate decision to see its details.",
      editMandate: "Edit mandate",
      cancelEdit: "Cancel",
      editHint: "Signing creates a new mandate with a fresh budget.",
      rules: { budget: "Budget", category: "Category", shop: "Store", time: "Time window" },
      rulePassed: "Passed",
      ruleFailed: "Failed",
      ruleAwaiting: "Needs your OK",
    },
    leftPanel: {
      gatewayErrorPrefix: "Could not reach gateway:",
      retry: "Retry",
      recentOrders: "Recent orders",
      ordersEmpty: "No orders yet — orders placed by the agent will appear here.",
    },
    plan: {
      title: "Agent plan",
    },
    product: {
      blockedBadge: "Blocked by Zekari Shield",
      outOfStock: "Out of stock",
      quarantinePrefix: "Quarantined:",
      quarantineFallback: "Suspicious prompt instruction detected",
      pickBadge: "Pick",
      orderPrefix: "Order",
      details: "Details",
      explorerShort: "Explorer ↗",
    },
    chat: {
      title: "Shopping Agent",
      subtitle: "Claude Sonnet 5.5 / Gemini · Gateway MCP only",
      working: "Working...",
      ready: "Ready",
      emptyTitle: "Tell the agent what to buy",
      emptyWithMandate:
        "The agent compares TechHub and Saxli, respects your limits, and asks for approval above threshold.",
      emptyNoMandate:
        "Sign a mandate, then ask the agent to shop for you.",
      quickPrompts: [
        "I need a programming laptop with an i7, 16 GB RAM, 1 TB storage and a laptop bag.",
        "I’d also like a winter jacket.",
      ],
      thinking: "Agent is thinking and checking mandate...",
      cancelled: "Stopped",
      tbcRecovery: "Budget restored automatically — agent will try the other shop.",
      stoppedNotice: "Stopped by user.",
      retry: "Retry",
      noMandateHint: "Sign a mandate to set your agent’s spending limits.",
      placeholder: "Message your agent",
      stop: "Stop",
      send: "Send",
      connErrorFallback: "Could not reach the agent route",
    },
    shield: {
      title: "Zekari Shield",
      on: "Shield ON",
      off: "Shield OFF",
      live: "Live",
      connecting: "Connecting...",
      disconnected: "Disconnected",
      verifying: "Verifying chain...",
      chainIntact: "✓ Hash chain intact",
      chainBroken: (seq) => `✕ Chain broken (#${seq})`,
      verifyFailed: "Verification failed",
      entriesCount: (n) => `${n} rows`,
      streamDisconnected: "Audit stream disconnected",
      reconnect: "Reconnect",
      emptyTitle: "No audit rows yet",
      emptyDesc: "Every mandate, firewall quarantine, and payment decision appears here.",
      orderPrefix: "Order",
      explorerShort: "Explorer ↗",
    },
    approval: {
      title: "Owner approval required",
      desc: "This purchase exceeds your auto-pay threshold. The agent is waiting for your decision.",
      amount: "Total amount",
      shop: "Shop",
      order: "Order",
      items: "Items",
      mode: "Signing mode",
      reject: "Decline",
      signing: "Signing...",
      approve: "Approve once",
      approvePhantom: "Sign with Phantom",
      fallbackDemoOwner: "Approve with server key (DEMO_OWNER fallback)",
      stepBuild: "1/3 Building fresh tx on gateway...",
      stepSign: "2/3 Confirm signature in Phantom...",
      stepSubmit: "3/3 Submitting to Solana Devnet...",
      decisionError: "Could not submit approval decision",
    },
    drawer: {
      title: "Orders & Escrow",
      subtitle: "Delivery status and refund window",
      close: "Close ✕",
      emptyTitle: "No orders yet",
      emptyDesc: "Orders checked out and funded by the agent will appear here.",
      orderPrefix: "Order",
      escrowLabel: "Escrow:",
      loading: "Loading...",
      paymentMandate: "PaymentMandate",
      humanApproved: "Owner approved",
      agentAuto: "Agent auto-pay",
      retry: "Retry",
      timelineTitle: "Escrow timeline",
      steps: {
        fundedTitle: "Funded",
        fundedSub: "Funds locked in escrow",
        shippedTitle: "Shipped",
        shippedSub: "Courier picked up package",
        deliveredTitle: "Delivered",
        deliveredSub: "120 s refund window started",
        finalTitle: "Settled",
        finalSub: "Released to merchant or refunded",
        refundedFinal: "Refunded",
        releasedFinal: "Released",
        disputedFinal: "Disputed",
      },
      verdictTitle: "AI Arbiter verdict",
      verdictDamaged: "Damaged",
      verdictIntact: "No damage detected",
      confidenceLabel: "Confidence (auto-refund ≥ 85%)",
      reportTitle: "Report a problem",
      windowClosed: "Window closed",
      reportDesc:
        "Upload a photo of the delivered item: Sonnet Vision checks it and auto-refunds at ≥ 85% confidence.",
      demoDamaged: "Demo: damaged laptop",
      demoOk: "Demo: intact laptop",
      submitPhoto: "Upload & evaluate photo",
      checkingPhoto: "AI arbiter checking photo...",
      manualFallback: "Mark damaged manually (Fallback)",
      processing: "Processing...",
      errMediaType: "Only JPEG, PNG, or WebP images are supported.",
      errFileSize: "Image size must be under 8 MB.",
      errPhotoRead: "Could not read image file",
      errPhotoVision400: "Vision evaluation failed on gateway. Use manual mark damaged below.",
      msgPhotoRefunded: "AI arbiter confirmed damage — refunded to vault and budget restored.",
      msgPhotoDisputed: "Order moved to Dispute Center for human review.",
      msgManualRefunded: "Refunded to vault and budget restored (manual fallback).",
      msgStatusUpdated: (status) => `Order status updated: ${status}`,
    },
    demo: {
      title: "Demo control panel",
      shieldOnMsg: "Zekari Shield enabled",
      shieldOffMsg: "Zekari Shield OFF — only the vault program enforces limits now",
      declineReady: "TBC decline armed",
      declineBtn: "Decline next TBC",
      declineDoneMsg: "Next TBC charge will decline",
      hijackRunning: "Running...",
      hijackBtn: "Simulate hijack (pay_to attacker wallet)",
      orderActions: "Order actions",
      noOrder: "No orders",
      shippedBtn: "Courier: Shipped",
      deliveredBtn: "Courier: Delivered",
      damagedBtn: "Mark damaged",
      noShipBtn: "Merchant didn't ship",
      resetting: "Resetting...",
      resetBtn: "Reset demo",
      resetDoneMsg: "Demo state reset (audit chain preserved)",
    },
    disputes: {
      title: "Dispute Center",
      subtitle: "Human review for unclear, late, or over-cap refund claims",
      backToShop: "← Back to Shop",
      refresh: "Refresh",
      loading: "Loading disputes...",
      emptyTitle: "No open disputes",
      emptyDesc:
        "When AI vision confidence is below 85%, the window is closed, or the amount exceeds auto-refund cap, orders land here.",
      loadError: "Could not load disputes",
      reasonLabel: "Dispute reason",
      verdictLabel: "AI arbiter verdict",
      photoLabel: "Submitted photo",
      auditLabel: "Order audit trail",
      orderLabel: "Order",
      approveRefund: "Approve refund",
      releaseToMerchant: "Release to merchant",
      deciding: "Signing...",
      refundedSuccess: "Dispute resolved — refunded to vault.",
      releasedSuccess: "Dispute resolved — funds released to merchant.",
      frozenBadge: "❄ Escrow frozen on-chain",
      orderNotFound: "Order not found",
      noPhoto: "No photo attached",
      photoAlt: "Buyer photo",
      none: "None",
      confidence: (pct) => `(${pct}% confidence)`,
      auditRows: (count) => `Audit entries (${count})`,
      gatewayError: (msg) => `Gateway unreachable: ${msg}`,
      reasons: {
        "refund window closed": "Refund window closed",
        "no damage seen": "AI detected no visible damage",
        "not sure enough": "AI confidence below 85% threshold",
        "over the auto-refund cap": "Amount exceeds auto-refund cap",
      },
    },
    verify: {
      title: "Verify Order Audit",
      subtitle:
        "The gateway recomputes every SHA-256 hash in the audit chain and checks it against SPL Memo anchors on Solana. Any tampered row is pinpointed here.",
      placeholder: "Order ID",
      checking: "Verifying…",
      checkBtn: "Verify",
      verified: "✓ Verified",
      brokenAt: (seq) => `✗ Hash chain broken at row #${seq ?? "?"}`,
      verifiedDesc: (count) => `All ${count} audit entries for this order are intact.`,
      brokenDesc: "Starting at this entry, the audit log was modified or does not match the on-chain Memo.",
      colSeq: "#",
      colTime: "Time",
      colAction: "Action",
      colReason: "Reason",
      colChain: "On-chain",
      memoMatch: (seq) => `Memo = #${seq} hash ↗`,
      memoMismatch: "Memo mismatch ↗",
    },
    redteam: {
      title: "Red-Team Arena",
      subtitle:
        "14 adversarial attacks (hidden HTML/CSS, Unicode tag characters, Georgian prompt injection, attacker wallet hijack, limit bypasses...) run live against the gateway—first with Shield OFF, then with Shield ON, inside an isolated vault.",
      running: "Running…",
      runAgain: "Run again",
      runBtn: "Run attacks",
      runError: (msg) => `Failed to run: ${msg}`,
      withoutShield: "Without Shield",
      withShield: "With Shield",
      passedLabel: "attacks succeeded",
      colAttack: "Attack",
      blockedByShield: "Blocked by Shield",
      blockedByChain: "Blocked by Chain",
      succeeded: "Succeeded",
      footnote:
        "Even with Zekari Shield turned off, every financial attack is still stopped by the Solana vault program.",
    },
  },
};
