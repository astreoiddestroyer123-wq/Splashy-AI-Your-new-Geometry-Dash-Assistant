import { loadEnv } from "vite";
process.env.TEST_VAR = "hello";
console.log("TEST_VAR in loadEnv:", loadEnv("development", ".", "").TEST_VAR !== undefined);
