import type { StorybookConfig } from "@storybook/nextjs-vite";
import tailwindcss from "@tailwindcss/vite";

const config: StorybookConfig = {
  stories: ["../components/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs"],
  framework: {
    name: "@storybook/nextjs-vite",
    options: {},
  },
  core: {
    allowedHosts: ["localhost", "127.0.0.1"],
    disableTelemetry: true,
  },
  docs: {
    autodocs: "tag",
  },
  // The Next.js app compiles Tailwind with @tailwindcss/turbopack, which Vite
  // cannot use. Storybook runs on Vite, so add the Vite plugin here.
  async viteFinal(viteConfig) {
    const { mergeConfig } = await import("vite");
    return mergeConfig(viteConfig, { plugins: [tailwindcss()] });
  },
};

export default config;
