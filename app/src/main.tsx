import { render } from "preact";
import { App } from "./App";
import "./tokens.css";
import "./app.css";

const root = document.getElementById("app");
if (!root) throw new Error("index.html has no #app");
render(<App />, root);
