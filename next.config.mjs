import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

/** @type {import('next').NextConfig} */
const config = {
  trailingSlash: true,
  turbopack: { root },
  outputFileTracingRoot: root,
  images: {
    remotePatterns: process.env.CLOUDINARY_CLOUD_NAME ? [{
      protocol: "https",
      hostname: "res.cloudinary.com",
      pathname: `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/**`,
      search: "",
    }] : [],
  },
};
export default config;
