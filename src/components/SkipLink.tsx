/**
 * "Skip to main content" link for keyboard users. It stays out of sight until it gets the keyboard focus (the first Tab),
 * then moves the focus to the invisible <SkipTarget /> at the start of the page's <main>, past the header.
 * It leaves the address bar alone, so the section jumps that read the #hash are not touched.
 */
export function SkipLink() {
  const skip = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('main-content');
    if (!target) return;
    e.preventDefault();
    // No scroll here: the page is already showing the top of the content, and the next Tab brings its first link into view.
    target.focus({ preventScroll: true });
  };
  return (
    <a href="#main-content" className="skip-link" onClick={skip}>
      Skip to main content
    </a>
  );
}

/** Where the skip link lands: first thing inside <main>, takes no space and is not reached by Tab on its own. */
export function SkipTarget() {
  return <span id="main-content" tabIndex={-1} className="sr-only" />;
}
