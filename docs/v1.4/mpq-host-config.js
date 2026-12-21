if (!window.OPENBW_MPQ_BASE_URL) {
    window.OPENBW_MPQ_BASE_URL = /^(www\.)?cnstl\.cn$/.test(location.hostname)
        ? new URL("assets", document.baseURI).href
        : "https://dgant.github.io/mpqs";
}

// The STL deployment probes these mirrors after the visitor confirms the download.
if (location.hostname === "cnstl.cn" && !window.OPENBW_MPQ_MIRRORS) {
    window.OPENBW_MPQ_MIRRORS = [
        window.OPENBW_MPQ_BASE_URL,
        "https://goldenfu.cn/stlrep-assets",
        "https://dgant.github.io/mpqs"
    ];
}
