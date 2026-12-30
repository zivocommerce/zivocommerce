// 1. Paste your provider's browser JavaScript inside init() below.
//    Remove the surrounding <script> and </script> tags. Keep all browser
//    code inside init(): this file is also imported during the Next.js build.
//    Use only trusted code and public widget IDs. Never put secrets here.
// 2. Add the origins required by your provider to the matching lists.
//    Uncomment and replace the examples. Use one quoted origin per entry,
//    including the protocol but no path, trailing slash, query or fragment.
//    Only connect allows a leading *. for regional service endpoints.
//    Check your provider's CSP guide or the browser console for blocked
//    origins. These permissions apply site-wide even when chat is off.
// 3. Redeploy after editing this file. Enable Live Chat in the admin panel
//    under Third-party Services. Changing the switch alone needs no rebuild.

export default {
  domains: {
    script: [
      // "https://cdn.example.com",
    ],
    connect: [
      // "https://api.example.com",
      // "wss://*.example.com",
    ],
    frame: [
      // "https://widget.example.com",
    ],
    style: [
      // "https://styles.example.com",
    ],
    font: [
      // "https://fonts.example.com",
    ],
    media: [
      // "https://sounds.example.com",
    ],
  },

  init() {
    // Paste your provider's JavaScript here. Use window for SDK globals.
    // For a <script src="..."></script> snippet, adapt this example:
    // const script = document.createElement("script");
    // script.src = "https://cdn.example.com/widget.js";
    // script.async = true;
    // document.head.appendChild(script);
    // return () => script.remove();
    //
    // Optionally return a cleanup function that shuts down the SDK when
    // the storefront unmounts. Removing a script alone cannot stop it.
  },

  setVisible(visible) {
    // Use the provider's show/hide API to hide the widget on excluded pages.
    // Example: window.MyChat?.[visible ? "show" : "hide"]();
  },
};
