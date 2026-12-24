import { past } from "./make";
import pastPapers from "./past/christian-religious-studies.json";
import why from "./past/why/christian-religious-studies.json";

export const questions = past("crs", pastPapers, { why });
