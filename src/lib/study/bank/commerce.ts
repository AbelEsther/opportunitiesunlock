import { past } from "./make";
import pastPapers from "./past/commerce.json";
import why from "./past/why/commerce.json";

export const questions = past("com", pastPapers, { why });
