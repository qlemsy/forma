import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import "@fontsource-variable/jetbrains-mono";
import "./index.css";
import App from "./App";

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  reset = () => {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("forma."))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* storage blocked */
    }
    location.reload();
  };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="max-w-md rounded-2xl border border-line bg-card p-6">
          <div className="text-lg font-semibold">Something went wrong</div>
          <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-xs text-mute">{String(this.state.error.message)}</pre>
          <button onClick={this.reset} className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black">
            Reset data and reload
          </button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
);
