// Keep bookmarks from when the story and glossary lived on the homepage.
function followMovedSection() {
  const hash = location.hash;
  if (!hash || document.getElementById(hash.slice(1))) return;
  if (hash === "#projects") {
    location.replace("/#projects");
  } else if (/^#(glossary|advisor|automated|captain|chief|echelon|governor|hub|interactive|operator|senate|worker|workspace)$/.test(hash)) {
    location.replace("/glossary/" + hash);
  } else if (location.pathname === "/" && /^#(story|night|paired|fleet|orchestrated|commanded|governed|open|tools|orbit|canon|scribe|formation|polity)$/.test(hash)) {
    location.replace("/story/" + hash);
  }
}

followMovedSection();
window.addEventListener("hashchange", followMovedSection);
