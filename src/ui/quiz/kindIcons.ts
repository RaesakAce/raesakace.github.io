import {
  BookOpen,
  Music,
  MapPin,
  ScanFace,
  type LucideIcon,
} from "lucide-react";
import type { Kind } from "../../quiz/kinds";

export const kindIcons: Record<Kind, LucideIcon> = {
  multipla: BookOpen,
  canzone: Music,
  luogo: MapPin,
  personaggio: ScanFace,
};
