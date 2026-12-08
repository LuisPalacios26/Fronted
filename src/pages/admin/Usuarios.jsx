import { useState } from 'react';
import { Search, UserPlus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useApi, useAccion } from '../../hooks/useApi';
import { usuarios as api } from '../../api';
import { Async, PageHeader, Avatar, Badge, Modal, Field, Toggle, Confirm, Empty, Tabs } from '../../components/ui';
import { fmtRelativo, fmtFechaHora } from '../../utils/format';

const TONO_ROL = { ADMIN: 'danger', COORDINADOR: 'violet', DOCENTE: 'indigo', ESTUDIANTE: 'teal' };

function UsuarioForm({ usuario, roles, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const [f, setF] = useState({
    rol_id: usuario?.rol_id || 4, nombres: usuario?.nombres || '', apellidos: usuario?.apellidos || '', email: usuario?.email || '',
    codigo_universitario: usuario?.codigo_universitario || '', dni: usuario?.dni || '', telefono: usuario?.telefono || '',
    activo: usuario?.activo ?? true, password: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const guardar = async (e) => {
    e.preventDefault();
    const { password, ...rest } = f;
    const r = await ejecutar(() => (usuario ? api.actualizar(usuario.id, rest) : api.crear(f)), usuario ? 'Usuario actualizado' : 'Usuario creado');
    if (r) onOk();
  };
  return (
    <Modal titulo={usuario ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose} ancho={620}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-user" disabled={enviando}>Guardar</button></>}>
      <form id="f-user" className="form" onSubmit={guardar}>
        <div className="form-grid">
          <Field label="Nombres" required><input className="input" value={f.nombres} onChange={set('nombres')} required maxLength={100} /></Field>
          <Field label="Apellidos" required><input className="input" value={f.apellidos} onChange={set('apellidos')} required maxLength={100} /></Field>
          <Field label="Correo institucional" required><input className="input" type="email" value={f.email} onChange={set('email')} required maxLength={150} /></Field>
          <Field label="Rol" required>
            <select className="select" value={f.rol_id} onChange={set('rol_id')}>{roles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>
          </Field>
          <Field label="Código universitario"><input className="input" value={f.codigo_universitario} onChange={set('codigo_universitario')} maxLength={30} /></Field>
          <Field label="DNI"><input className="input" value={f.dni} onChange={set('dni')} maxLength={20} /></Field>
          <Field label="Teléfono"><input className="input" value={f.telefono} onChange={set('telefono')} maxLength={30} /></Field>
          {!usuario && <Field label="Contraseña inicial" hint="Si se deja vacío: edupro123"><input className="input" type="text" value={f.password} onChange={set('password')} /></Field>}
        </div>
        <Toggle checked={f.activo} onChange={set('activo')} label="Cuenta activa" />
      </form>
    </Modal>
  );
}

export default function Usuarios() {
  const { usuario: yo, esAdmin } = useAuth();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const [rol, setRol] = useState('');
  const [q, setQ] = useState('');
  const st = useApi(() => api.listar({}), []);
  const roles = useApi(() => api.roles(), []);
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const recargar = () => st.reload({ silencioso: true });

  return (
    <>
      <PageHeader titulo="Usuarios" subtitulo="Gestión de cuentas, roles y accesos (tablas usuarios y roles)">
        {esAdmin && <button className="btn btn-primary" onClick={() => setForm({})}><UserPlus size={16} /> Nuevo usuario</button>}
      </PageHeader>
      <Async state={st}>
        {(lista) => {
          const cuenta = (r) => lista.filter((u) => u.rol === r).length;
          const s = q.toLowerCase();
          const filas = lista.filter((u) => (!rol || u.rol === rol) && (!s || `${u.nombre_completo} ${u.email} ${u.codigo_universitario || ''} ${u.dni || ''}`.toLowerCase().includes(s)));
          return (
            <>
              <Tabs activo={rol} onChange={setRol} tabs={[{ id: '', label: 'Todos', count: lista.length }, ...['ADMIN', 'COORDINADOR', 'DOCENTE', 'ESTUDIANTE'].map((r) => ({ id: r, label: r.charAt(0) + r.slice(1).toLowerCase(), count: cuenta(r) }))]} />
              <div className="toolbar"><div className="input-icon"><Search size={16} /><input className="input" placeholder="Buscar por nombre, correo, código o DNI…" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
              <div className="card table-wrap">
                {filas.length === 0 ? <Empty titulo="Sin resultados" /> : (
                  <table className="table">
                    <thead><tr><th>Usuario</th><th>Rol</th><th>Código</th><th>DNI</th><th>Teléfono</th><th>Último acceso</th><th>Estado</th>{esAdmin && <th />}</tr></thead>
                    <tbody>
                      {filas.map((u) => (
                        <tr key={u.id}>
                          <td><div className="cell-user"><Avatar usuario={u} size={32} /><div><span className="strong">{u.nombre_completo}</span><span className="small muted">{u.email}</span></div></div></td>
                          <td><Badge tone={TONO_ROL[u.rol]}>{u.rol}</Badge></td>
                          <td>{u.codigo_universitario || '—'}</td>
                          <td>{u.dni || '—'}</td>
                          <td className="nowrap">{u.telefono || '—'}</td>
                          <td className="small nowrap" title={fmtFechaHora(u.ultimo_acceso)}>{u.ultimo_acceso ? fmtRelativo(u.ultimo_acceso) : 'Nunca'}</td>
                          <td>{esAdmin && u.id !== yo.id ? (
                            <Toggle checked={u.activo} onChange={async (v) => { await ejecutar(() => api.actualizar(u.id, { activo: v }), v ? 'Usuario activado' : 'Usuario desactivado'); recargar(); }} />
                          ) : <Badge tone={u.activo ? 'success' : 'neutral'}>{u.activo ? 'Activo' : 'Inactivo'}</Badge>}</td>
                          {esAdmin && (
                            <td className="text-right nowrap">
                              <button className="icon-btn" title="Editar" onClick={() => setForm({ usuario: u })}><Pencil size={16} /></button>
                              {u.id !== yo.id && <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(u)}><Trash2 size={16} /></button>}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          );
        }}
      </Async>
      {form && roles.data && <UsuarioForm usuario={form.usuario} roles={roles.data} onClose={() => setForm(null)} onOk={() => { setForm(null); recargar(); }} />}
      {borrar && <Confirm enviando={enviando} mensaje={`¿Eliminar a ${borrar.nombre_completo}? Si es docente de algún curso o autor de anuncios no se podrá eliminar (ON DELETE RESTRICT); en ese caso desactívalo.`}
        onClose={() => setBorrar(null)} onConfirm={async () => { if (await ejecutar(() => api.eliminar(borrar.id), 'Usuario eliminado')) { setBorrar(null); recargar(); } else setBorrar(null); }} />}
    </>
  );
}
