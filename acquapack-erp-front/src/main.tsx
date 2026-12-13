import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { installAuthFetchInterceptor } from "./lib/auth";

installAuthFetchInterceptor();

createRoot(document.getElementById("root")!).render(<App />);
