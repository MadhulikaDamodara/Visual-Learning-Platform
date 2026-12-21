import { useState } from 'react';
const URL = 'https://emkc.org/api/v2/piston/execute';
const MAP = {
  cpp:    { language:'cpp',    version:'10.2.0' },
  java:   { language:'java',   version:'15.0.2' },
  python: { language:'python', version:'3.10.0' },
};
export function useCodeRunner() {
  const [output, setOutput] = useState('');
  const [error,  setError]  = useState('');
  const [running,setRunning]= useState(false);
  const run = async (code, lang, stdin='') => {
    setRunning(true); setOutput(''); setError('');
    try {
      const {language,version} = MAP[lang];
      const res = await fetch(URL, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ language, version, files:[{content:code}], stdin }),
      });
      const d = await res.json();
      const out = d.run?.stdout || '';
      const err = d.run?.stderr || d.compile?.stderr || '';
      if (err) setError(err); else setOutput(out || 'No output produced.');
    } catch(e) {
      setError('Network error. Check connection and try again.');
    }
    setRunning(false);
  };
  return { output, error, running, run };
}
