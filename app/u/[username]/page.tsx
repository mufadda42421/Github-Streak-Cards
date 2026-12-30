import type { Metadata } from "next";
import StreakCardsApp from "@/components/StreakCardsApp";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const safeName = decodeURIComponent(username).replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39) || "GitHub";

  return {
    title: `@${safeName}`,
    description: `GitHub streak card, contribution graph and public projects for @${safeName}.`,
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  let initialUsername = username;
  try {
    initialUsername = decodeURIComponent(username);
  } catch {
    // Keep the raw value. The app will treat an invalid name as "user not found".
  }

  return <StreakCardsApp initialUsername={initialUsername} />;
}
