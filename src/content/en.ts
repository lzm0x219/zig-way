export const en = {
  pageTitle: "Zig | A language and toolchain for systems programming",
  skipToContent: "Skip to content",
  primaryNav: "Main navigation",
  headline: ["A language for", "systems software."],
  summary:
    "Run code at compile time, choose your own memory allocator, and cross-compile with the same toolchain.",
  learn: "Learn",
  gettingStarted: "Get started",
  download: "Download Zig",
  reference: "Reference",
  community: "Community",
  languages: "Choose language",
  stable: "Stable release",
  compileTime: "Compile time",
  typeExpression: "Type expression",
  resultType: "Resulting type",
  exampleValue: "Example value",
  byteCount: "4 bytes",
  exampleHeading: "A function that returns a type",
  exampleDescription:
    "Packet takes a length known at compile time and returns an array type. Packet(4) gives you [4]u8, an array that holds four bytes.",
  moreExamples: "More code examples",
  exampleLabel: "Zig example and test output",
  memoryExample: {
    title: "Memory and errors",
    description:
      "The caller supplies an allocator. The test checks that an invalid ID returns an error and that allocated memory is freed.",
  },
  cExample: {
    title: "Call Zig from a C project",
    description:
      "Export a function with the C ABI, build it as a static library, then link it into the C executable.",
  },
  copy: "Copy code",
  copyCommand: "Copy command",
  copied: "Copied",
  copyError: "Couldn’t copy. Select and copy the text manually.",
  releaseNotes: "Release notes",
  languageOverview: "Language overview",
  capabilities: {
    title: "Why Zig",
    compileTime: {
      title: "Types at compile time",
      description: "Build concrete types from compile-time values with ordinary functions.",
    },
    memory: {
      title: "Explicit memory and errors",
      description:
        "Choose the allocator. Error propagation and resource cleanup are visible in the code.",
    },
    cInterop: {
      title: "C and C++ toolchain",
      description:
        "Compile existing C and C++ code or link Zig into a C project through the C ABI.",
    },
    crossCompile: {
      title: "Cross-compilation",
      description: "Target a different CPU or operating system with the same Zig toolchain.",
    },
  },
  fullExample: "View full example",
  crossCompile: {
    description: "Change the target to build the same program for Linux, Windows, or macOS.",
    target: "Target platform",
  },
  pageNavigation: "On this page",
  releases: {
    title: "Choose a Zig version",
    development: "Development build",
    stableDescription: "Use the stable build for learning and everyday projects.",
    developmentDescription: "Try upcoming changes and follow Zig development.",
    standardLibrary: "Standard library",
  },
  projectFlow: {
    officialGuide: "Official getting started guide",
    copyCommands: "Copy all commands",
    filesTitle: "Files created by zig init",
    buildScript: "Defines the project’s build, run, and test steps.",
    manifest:
      "Declares package metadata and dependencies. Dependencies fetched by URL are checked against a content hash.",
    programFile: "Entry point of the executable program.",
    libraryFile: "Root source file for the template’s library module.",
    title: "Your first Zig project",
    description:
      "Once Zig is installed, use these commands in a terminal to create, run, and test a starter project.",
    init: "Create the project",
    run: "Run the program",
    test: "Run the tests",
  },
  buildModes: {
    title: "Build modes",
    description:
      "Choose an optimization goal for the same source. These are the default settings for runtime safety checks.",
    mode: "Mode",
    priority: "Priority",
    safetyChecks: "Safety checks",
    enabled: "On",
    disabled: "Off",
    debug: "Debugging and build speed",
    safe: "Optimization with checks",
    fast: "Runtime speed",
    small: "Binary size",
    reference: "Optimization mode reference",
  },
  ecosystem: {
    title: "Built with Zig",
    ghostty: "A terminal emulator with native interfaces and an embeddable terminal library.",
    tigerBeetle: "A database built for financial transactions, with its core written in Zig.",
    zls: "A language server with completions, diagnostics, and go-to-definition for Zig.",
  },
  communitySection: {
    title: "Community and development",
    description:
      "Zig’s forums and chat groups are independently run. The project’s source code, issues and proposals live on Codeberg.",
    directory: "Find a community",
    source: "Codeberg repository",
    devlog: "Development log",
    news: "Project news",
    conduct: "Code of conduct",
  },
  foundation: {
    title: "Zig Software Foundation",
    description:
      "The nonprofit Zig Software Foundation supports development of the language. Donations help fund the work of core contributors.",
    support: "Foundation and donations",
    sponsors: "Foundation sponsors",
    sponsorList: "Official sponsor list",
  },
  footer: "An independent Zig community site.",
  officialSite: "Official Zig website",
  artworkLicenses: "Zig artwork licenses",
  translation: {
    source: "Read the English original",
    stale: "This translation is awaiting review.",
    report: "Report a translation issue",
    download: "Download a translation feedback template",
  },
  rss: {
    title: "Zig stable releases",
    description: "Stable releases from the official Zig download index.",
  },
};

export type HomeCopy = typeof en;
