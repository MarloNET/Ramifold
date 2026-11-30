// Node header of UI-003 (TechSpec 2.16, 4.3): "<number> <title>" as the h1 of the page; the title wraps over several
// lines. The root has no number. The icon row of the node actions follows with the tasks of these actions.

export function NodeHeader({ number, title }: { number: string | null; title: string }) {
  return (
    <header className="node-header">
      <h1 className="node-header__title">
        {number !== null && <span className="node-header__number">{number} </span>}
        {title}
      </h1>
    </header>
  );
}
