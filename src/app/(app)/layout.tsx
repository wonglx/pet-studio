import { BottomTabBar } from "@/components/layout/bottom-tab-bar"
import { Sidebar } from "@/components/layout/sidebar"
import { StaffProvider } from "@/components/staff/staff-provider"

/**
 * App shell: sidebar on iPad, bottom tab bar on phones.
 * StaffProvider sends you to the PIN screen if nobody is unlocked.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <StaffProvider>
      <div className="flex h-dvh">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[calc(82px+env(safe-area-inset-bottom)+16px)] md:px-6 md:pt-6 md:pb-6">
          {children}
        </main>
        <BottomTabBar />
      </div>
    </StaffProvider>
  )
}
