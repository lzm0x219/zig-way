import { readSiteOrigin } from "./site-url.mjs";

const { error } = readSiteOrigin(process.env.SITE_URL);

if (error) {
  console.error(error);
  process.exitCode = 1;
}
