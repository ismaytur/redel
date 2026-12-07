// Fails when app/dist is not safe or ready to publish.
import { fileURLToPath } from "node:url";
import { siteProblems } from "./siteCheck.ts";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const problems = siteProblems(at("app/dist"), [at("docs"), at("exam-materials")]);
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exitCode = 1;
else console.log("app/dist is fit to publish");
