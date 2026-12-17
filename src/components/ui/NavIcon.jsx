import {
  House,
  ForkKnife,
  Barbell,
  User,
  ArrowLeft,
  ClipboardText,
  ChartLineUp,
  Image as ImageIcon,
  ChatCircle,
  CreditCard,
  Gear,
  CheckSquare,
  CalendarBlank,
  Bell,
  Sparkle,
  Moon,
  CheckCircle,
  Egg,
  Wallet,
  BowlFood,
  Camera,
  WarningCircle,
  BookOpen,
  Key,
  Trash,
  Vibrate,
} from "@phosphor-icons/react";

const NAV_ICON_COMPONENTS = {
  home: House,
  food: ForkKnife,
  train: Barbell,
  me: User,
  back: ArrowLeft,
  program: ClipboardText,
  progress: ChartLineUp,
  photo: ImageIcon,
  msg: ChatCircle,
  card: CreditCard,
  gear: Gear,
  check: CheckSquare,
  calendar: CalendarBlank,
  bell: Bell,
  sparkle: Sparkle,
  moon: Moon,
  checkcircle: CheckCircle,
  egg: Egg,
  wallet: Wallet,
  bowl: BowlFood,
  camera: Camera,
  warning: WarningCircle,
  book: BookOpen,
  key: Key,
  trash: Trash,
  vibrate: Vibrate,
};

export function NavIcon({ name, size = 21, color = "currentColor", rotate = 0 }) {
  const Icon = NAV_ICON_COMPONENTS[name];
  if (!Icon) return null;
  return (
    <span style={{ display: "inline-flex", color, transform: rotate ? `rotate(${rotate}deg)` : undefined }}>
      <Icon size={size} weight="bold" />
    </span>
  );
}
