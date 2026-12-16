export default function Avatar({ avatar, color, small }: { avatar: string; color: string; small?: boolean }) {
  return (
    <span className={`avatar${small ? " avatar-sm" : ""}`} style={{ background: color }} aria-hidden>
      {avatar}
    </span>
  );
}
