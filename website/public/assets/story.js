// Old /story/ bookmarks retain their fragment after the redirect to /.
function followMovedSection() {
  const hash = location.hash;
  if (!hash) return;
  if (hash === "#projects") {
    location.replace("/projects/#projects");
  } else if (hash === "#glossary" ||
      Array.from(document.links).some(link => link.pathname === "/glossary/" && link.hash === hash)) {
    location.replace("/glossary/" + hash);
  }
}

followMovedSection();
window.addEventListener("hashchange", followMovedSection);
