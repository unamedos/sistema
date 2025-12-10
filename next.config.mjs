import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  // Fix: when Next detects multiple lockfiles it may infer the wrong
  // workspace root. Setting `outputFileTracingRoot` to this project
  // directory silences the warning and ensures correct tracing root.
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
