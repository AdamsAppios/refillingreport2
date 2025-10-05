import { Link } from "react-router-dom";
import sites from "../sites/index.js";

export default function Sites() {
  return (
    <main>
      <h2>RefillingReport – Sites</h2>
      <ul>
        {sites.map((s) => (
          <li key={s.path}>
            <Link to={s.path}>{s.name}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
