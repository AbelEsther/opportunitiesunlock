import { past } from "./make";
import pastPapers from "./past/principles-of-accounts.json";
import why from "./past/why/principles-of-accounts.json";

export const questions = past("acc", pastPapers, { why });
