import { useMemo, useState } from 'react';
import { History, Eye } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { sistema } from '../../api';
import { Async, PageHeader, Badge, Modal, Empty, Avatar } from '../../components/ui';
import { fmtFechaHora } from '../../utils/format';

const TONO = { INSERT: 'success', UPDATE: 'info', DELETE: 'danger' };

export default function Auditoria() {
  const [tabla, setTabla] = useState('');
  const [accion, setAccion] = useState('');
  const [ver, setVer] = useState(null);
  const st = useApi(() => sistema.auditoria({ tabla, accion }), [tabla, accion]);
  const stats = useApi(() => sistema.estadisticas(), []);
  const tablas = useMemo(() => Object.keys(stats.data || {}).sort(), [stats.data]);
  const [pagina, setPagina] = useState(0);
  const POR_PAG = 25;

  return (
    <>
      <PageHeader titulo="Auditoría" subtitulo="Registro de cambios sobre la base de datos (tabla auditoria)" />
      <div className="toolbar">
        <select className="select" value={tabla} onChange={(e) => { setTabla(e.target.value); setPagina(0); }}>
          <option value="">Todas las tablas</option>
          {tablas.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className="select" value={accion} onChange={(e) => { setAccion(e.target.value); setPagina(0); }}>
          <option value="">Todas las acciones</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option>
        </select>
      </div>
      <Async state={st}>
        {(lista) => {
          if (!lista.length) return <div className="card"><Empty icon={History} titulo="Sin registros" texto="Realiza cambios en el sistema y aparecerán aquí." /></div>;
          const pags = Math.ceil(lista.length / POR_PAG);
          const filas = lista.slice(pagina * POR_PAG, (pagina + 1) * POR_PAG);
          return (
            <div className="card">
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>#</th><th>Fecha</th><th>Usuario</th><th>Tabla</th><th>Acción</th><th>Registro</th><th>IP</th><th /></tr></thead>
                  <tbody>
                    {filas.map((a) => (
                      <tr key={a.id}>
                        <td className="muted">{a.id}</td>
                        <td className="nowrap">{fmtFechaHora(a.created_at)}</td>
                        <td>{a.usuario ? <div className="cell-user"><Avatar usuario={a.usuario} size={26} /><span>{a.usuario.nombre_completo}</span></div> : <span className="muted">Sistema</span>}</td>
                        <td><span className="code-pill">{a.tabla}</span></td>
                        <td><Badge tone={TONO[a.accion] || 'neutral'}>{a.accion}</Badge></td>
                        <td>{a.registro_id ?? '—'}</td>
                        <td className="muted small">{a.ip}</td>
                        <td className="text-right"><button className="icon-btn" title="Ver detalle" onClick={() => setVer(a)}><Eye size={16} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="row between pad">
                <span className="small muted">{lista.length} registro(s)</span>
                <div className="row">
                  <button className="btn btn-sm" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</button>
                  <span className="small">{pagina + 1} / {pags}</span>
                  <button className="btn btn-sm" disabled={pagina >= pags - 1} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
                </div>
              </div>
            </div>
          );
        }}
      </Async>
      {ver && (
        <Modal titulo={`${ver.accion} en ${ver.tabla} #${ver.registro_id ?? ''}`} onClose={() => setVer(null)} ancho={680}>
          <div className="grid grid-2">
            <div><h4 className="mb" style={{ marginBottom: 6 }}>datos_antes</h4><pre className="json">{ver.datos_antes ? JSON.stringify(ver.datos_antes, null, 2) : 'NULL'}</pre></div>
            <div><h4 className="mb" style={{ marginBottom: 6 }}>datos_despues</h4><pre className="json">{ver.datos_despues ? JSON.stringify(ver.datos_despues, null, 2) : 'NULL'}</pre></div>
          </div>
        </Modal>
      )}
    </>
  );
}
