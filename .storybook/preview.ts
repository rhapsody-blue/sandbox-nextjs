import type { Preview } from "@storybook/nextjs-vite";
import "../app/globals.css";

const preview: Preview = {
  parameters: {
    // Components use App Router hooks/links (next/navigation, next/link).
    nextjs: {
      appDirectory: true,
    },
  },
};

export default preview;
