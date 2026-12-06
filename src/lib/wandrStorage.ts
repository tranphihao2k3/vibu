import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { Trip, WandrReview } from "@/types/wandr";

export async function fetchTripsFromCloud(): Promise<Trip[] | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from("wandr_trips")
      .select("data")
      .order("updated_at", { ascending: false })
      .limit(30);

    if (error || !data) return null;
    return data.map((row) => row.data as Trip);
  } catch {
    return null;
  }
}

export async function upsertTripToCloud(
  trip: Trip,
  userId?: string | null
): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from("wandr_trips").upsert(
      {
        id: trip.id,
        owner_id: userId || null,
        title: trip.title,
        destination: trip.destination,
        is_public: Boolean(trip.isPublished),
        clone_count: trip.cloneCount || 0,
        data: trip,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteTripFromCloud(tripId: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase
      .from("wandr_trips")
      .delete()
      .eq("id", tripId);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchReviewsFromCloud(): Promise<WandrReview[] | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from("wandr_reviews")
      .select("data")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error || !data) return null;
    return data.map((row) => row.data as WandrReview);
  } catch {
    return null;
  }
}

export async function upsertReviewToCloud(
  review: WandrReview,
  userId?: string | null
): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from("wandr_reviews").upsert(
      {
        id: review.id,
        author_id: userId || null,
        place_id: review.placeId,
        place_name: review.placeName,
        destination: review.destination,
        data: review,
        likes: review.likes,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
