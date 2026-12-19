import { Redirect, useLocalSearchParams } from "expo-router";

/** Old "explore" entry (welcome "Get Started"): browsing now lives in the Services tab and category pages. */
export default function Explore() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  return typeof category === "string" ? (
    <Redirect href={{ pathname: "/category/[slug]", params: { slug: category } }} />
  ) : (
    <Redirect href="/home" />
  );
}
