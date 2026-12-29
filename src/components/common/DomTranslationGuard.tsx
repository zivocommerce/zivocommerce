"use client";

// Browser page translation (Chrome's built-in translate, notably on iOS) wraps
// text nodes in <font> elements behind React's back. React then calls
// removeChild/insertBefore with nodes whose parent changed and the browser
// throws NotFoundError, crashing the whole page. Must run before hydration.
// See https://github.com/facebook/react/issues/11538
//
// React warns in development when a component renders a <script> tag.
// Serve it as JavaScript so the browser runs it during HTML parsing, then
// switch to text/plain on the client so later navigations stay quiet.
// The prototype patch from the first load remains in place.
const script = `(function(){
if (typeof Node !== "function" || !Node.prototype) return;
var removeChild = Node.prototype.removeChild;
Node.prototype.removeChild = function (child) {
  if (child.parentNode !== this) {
    if (child.parentNode) child.parentNode.removeChild(child);
    return child;
  }
  return removeChild.apply(this, arguments);
};
var insertBefore = Node.prototype.insertBefore;
Node.prototype.insertBefore = function (newNode, referenceNode) {
  if (referenceNode && referenceNode.parentNode !== this) {
    return this.appendChild(newNode);
  }
  return insertBefore.apply(this, arguments);
};
})();`;

export default function DomTranslationGuard() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
