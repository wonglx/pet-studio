import { HotelScreen } from "./hotel-screen"

export const metadata = { title: "Pet Hotel · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function PetHotelPage() {
  return <HotelScreen />
}
