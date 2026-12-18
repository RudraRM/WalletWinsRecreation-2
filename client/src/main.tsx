import { createRoot } from "react-dom/client";
import { endGuest } from "./lib/guest";
import { queryClient } from "./lib/queryClient";
import App from "./App";
import "./index.css";
import "./visual.css";

const root = createRoot(document.getElementById("root")!);
root.render(<App />);

// A browser can freeze an entire document for Back/Forward navigation.
window.addEventListener("pagehide", () => {
  root.unmount();
  endGuest();
  queryClient.clear();
});
window.addEventListener("pageshow", event => {
  if (event.persisted) window.location.reload();
});
