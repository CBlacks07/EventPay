// Affiches proposées aux organisateurs en attendant l'envoi de leurs propres images
export const gallery = [
  { src: "/images/festival.jpg", label: "Festival" },
  { src: "/images/afro-night.jpg", label: "Soirée" },
  { src: "/images/annees-90.jpg", label: "Foule" },
  { src: "/images/reveillon.jpg", label: "Fête" },
  { src: "/images/rap.jpg", label: "Concert" },
  { src: "/images/gospel.jpg", label: "Scène" },
  { src: "/images/kpalime-live.jpg", label: "Live" },
  { src: "/images/unplugged.jpg", label: "Plein air" },
  { src: "/images/jazz.jpg", label: "Jazz" },
  { src: "/images/open-mic.jpg", label: "Chanteur" },
  { src: "/images/salsa.jpg", label: "Danse" },
  { src: "/images/standup.jpg", label: "Spectacle" },
  { src: "/images/conference.jpg", label: "Conférence" },
  { src: "/images/football.jpg", label: "Sport" },
] as const;

export const galleryPaths = gallery.map((g) => g.src) as string[];
