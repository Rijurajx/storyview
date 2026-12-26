// The app's own line icons, so the site and the app share one hand.
const paths = {
  story:
    "M3 17.5Q7.5 15.8 12 17.5T21 17.5M6 21Q9 19.8 12 21T18 21M6.6 14A5.4 5.4 0 0 1 17.4 14M12 3.5V5.6M4.6 6.7L6.1 8.2M19.4 6.7L17.9 8.2",
  boards:
    "M4.5 8.2L13.8 6.6L15.4 16.2L6.1 17.8ZM9 6.9L9.4 4.2L19.6 5.7L18.2 15.6L15.6 15.2M7.2 14.6L9.6 11.9L11.2 13.3L12.8 11",
  voices:
    "M12 14.5A3 3 0 0 0 15 11.5V6.5A3 3 0 0 0 9 6.5V11.5A3 3 0 0 0 12 14.5ZM6 11.5A6 6 0 0 0 18 11.5M12 17.5V21M9 21H15",
  letter:
    "M3.5 6.5H20.5V18H3.5ZM3.8 7L12 13.4L20.2 7M3.8 17.6L9.6 11.8M20.2 17.6L14.4 11.8",
  tune: "M4 7H10M15 7H20M4 17H8M13 17H20M12.5 9.5A2.5 2.5 0 1 0 12.5 4.5A2.5 2.5 0 1 0 12.5 9.5M10.5 19.5A2.5 2.5 0 1 0 10.5 14.5A2.5 2.5 0 1 0 10.5 19.5",
  down: "M12 5V18M6.5 12.8L12 18.5L17.5 12.8",
  close: "M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5",
  next: "M9.5 5.5L16 12L9.5 18.5",
  places:
    "M12 21C7.6 16.2 5.5 13 5.5 9.9A6.5 6.5 0 0 1 18.5 9.9C18.5 13 16.4 16.2 12 21ZM12 12.3A2.4 2.4 0 1 0 12 7.5A2.4 2.4 0 1 0 12 12.3",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark() {
  return (
    <svg className="mark" viewBox="0 -1 48 34" aria-hidden="true">
      <path d="M2 23Q13 19 24 23T46 23M2 30Q13 26 24 30T46 30M12 19A12 12 0 0 1 36 19M24 0V5M13 3L15 7M4 10L9 13M35 3L33 7M44 10L39 13" />
    </svg>
  );
}
