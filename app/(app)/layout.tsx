import { Sidebar } from "@/components/layout/sidebar";

/** Layout of the signed-in application: sidebar and page content. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="min-h-screen md:ml-56">{children}</main>
    </div>
  );
}
