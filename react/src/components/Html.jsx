import { useEffect, useRef } from 'react';
import { typeset } from '../lib/util.js';

/* HTML (aus inlineMd / rich / mdToHtml / ansAnalysis) einhängen und Mathe setzen. */
export default function Html({ html, tag: Tag = 'div', math = true, ...rest }) {
  const ref = useRef(null);
  useEffect(() => { if (math && ref.current) typeset(ref.current); });
  return <Tag ref={ref} dangerouslySetInnerHTML={{ __html: html }} {...rest} />;
}
