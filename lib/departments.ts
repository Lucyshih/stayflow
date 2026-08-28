export type Task = {
  id: string;
  department: string;
  guest_name: string;
  room_number: string;
  type: string;
  description: string;
  status: string;
  created_at: string;
};

export type Reservation = {
  id: string;
  guest_name: string;
  room_number: string;
  facility: string;
  date: string;
  time: string;
  status: string;
  created_at: string;
};

export type DepartmentConfig = {
  key: "kitchen" | "spa";
  label: string;
  emoji: string;
  keywords: string[];
};

export const DEPARTMENTS: DepartmentConfig[] = [
  {
    key: "kitchen",
    label: "Kitchen",
    emoji: "\u{1F37D}\u{FE0F}",
    keywords: [
      "kitchen",
      "restaurant",
      "dining",
      "room service",
      "food",
      "餐廳",
      "餐飲",
      "廚房",
    ],
  },
  {
    key: "spa",
    label: "Spa",
    emoji: "\u{1F486}",
    keywords: [
      "spa",
      "massage",
      "wellness",
      "bath",
      "水療",
      "按摩",
      "浴",
    ],
  },
];

export function matchesDepartment(value: string, keywords: string[]): boolean {
  const normalized = value.toLowerCase();
  return keywords.some((keyword) => normalized.includes(keyword.toLowerCase()));
}
