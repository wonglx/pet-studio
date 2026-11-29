import { HomeScreen } from "./home-screen"

export const metadata = { title: "Home · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function HomePage() {
  return <HomeScreen />
}
