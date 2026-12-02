import { adminDashboardCards, adminFileSections, matchesAdminSection, adminFileOrder } from '../../components/BackOffice/adminFileSections';
import { useSearchParams } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { operationsTheme, operationsCard } from '../../components/BackOffice/operationsTheme';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, InputAdornment, MenuItem, Paper, Tab, Tabs, TextField, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Skeleton } from '@mui/material';
import { ArrowForwardRounded, RefreshRounded, SearchRounded, SolarPowerOutlined, ElectricBoltOutlined, FactCheckOutlined, FolderOutlined, FilterListOffOutlined, VisibilityOutlined, AccountBalanceOutlined } from '@mui/icons-material';
import { getWebQueue, getWebDocuments } from '../../services/webWorkflowService';
import WebFileWorkspace, { DocumentPreview } from '../../components/BackOffice/WebFileWorkspace';
const currency = value => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
}).format(value);
const fieldSections = [
    ['field_load_pending','New Load Files Pending','load_offline'], ['field_load_done','Load Files Submitted','field_load_done'],
  ['field_solar_pending','New Solar Files Pending','meter_application'], ['field_solar_done','Solar Files Submitted','field_solar_done'],
  ['field_work_pending','Solar Work Completion Pending','work_completion'], ['field_work_done','Solar Work Completion Submitted','field_work_done'],
  ['field_meter_pending','Meter Installation Pending','meter_installed'], ['field_meter_done','Meter Installation Completed','field_meter_done']
];
const loanSections = [
  ['loan_first_pending','Loan 1st Installment File Pending','loan_first'], ['loan_first_done','Loan 1st Installment File Submitted','loan_first_done'],
  ['loan_second_pending','Loan 2nd Installment File Pending','loan_second'], ['loan_second_done','Loan 2nd Installment File Submitted','loan_second_done']
];
const portalSections = [
  ['portal_installation_pending','Online Installation Pending','installation_details'], ['portal_installation_done','Online Installation Completed','portal_installation_done'],
  ['portal_subsidy_pending','Subsidy Redeem Pending','subsidy'], ['portal_subsidy_done','Subsidy Redeemed Completed','portal_subsidy_done']
];
const installationSections = [
  ['installation_work_pending','Installation Pending','installation'], ['installation_work_done','Installation Completed','installation_work_done'],
  ['installation_feedback_pending','Client Feedback Pending','feedback'], ['installation_feedback_done','Client Feedback Completed','installation_feedback_done']
];
const onlineSections = [
  ['online_load_pending','Load / Name Transfer / New Connection File Pending'], ['online_load_done','Load / Name Transfer / New Connection File Completed'],
  ['online_loan_pending','Loan File Pending'], ['online_loan_done','Loan File Completed'],
  ['online_solar_pending','Solar File Pending'], ['online_solar_done','Solar File Completed']
];
const accountsSections = [
  ['accounts_new_pending','New File Payment Verification Pending'],
  ['accounts_after_pending','After Installation Payment Verification Pending'],
  ['accounts_final_pending','Final Payment Verification Pending'],
  ['accounts_final_done','Final Payment Verification Completed']
];
const matchesTrack = (file, value) => {
  if (value === 'all') return true;
  if (value.startsWith('stage_')) return matchesAdminSection(file,value);
  if (accountsSections.some(([key])=>key===value)) return file.accounts_section === value;
  if (value.startsWith('online_')) {
    if (file.awaiting_approval || file.file_status === 'Cancelled') return false;
    if (value === 'online_load_done') return Number(file.online_load_done) === 1;
    if (value === 'online_solar_done') return Number(file.online_solar_done) === 1;
    if (value === 'online_loan_done') return Number(file.loan_first_done) === 1 || Number(file.loan_second_done) === 1;
    if (file.file_status === 'Completed') return false;
    if (value === 'online_load_pending') return ['load_online','load_offline','load_approval'].includes(file.workflow_step);
    if (value === 'online_loan_pending') return Number(file.is_loan) === 1 &&
      (!Number(file.loan_first_done) && ['load_online','load_demand','load_offline','load_approval'].includes(file.workflow_step) ||
        ['loan_first','loan_second'].includes(file.workflow_step));
    return value === 'online_solar_pending' && file.workflow_step === 'solar_online';
  }
  const section = [...fieldSections,...loanSections,...portalSections,...installationSections].find(([key])=>key===value);
  if (section) {
    return !!section && (value.endsWith('_done') ? Number(file[section[2]]) === 1 : file.file_status !== 'Completed' && (file.workflow_step === section[2] || (value === 'field_load_pending' && file.workflow_step === 'load_approval' && !Number(file.field_load_done)) || (value === 'loan_first_pending' && file.workflow_step === 'load_approval' && Number(file.loan_online_done) && !Number(file.loan_first_done)) || (value === 'loan_first_pending' && file.workflow_step === 'load_offline' && Number(file.workflow_version || 1) >= 2 && Number(file.loan_online_done) && !Number(file.loan_first_done)) || (value === 'field_work_pending' && file.workflow_step === 'installation_details' && !Number(file.field_work_done)) || (value === 'loan_second_pending' && file.workflow_step === 'installation_details' && !Number(file.loan_second_done))) && (file.can_act || ['load_approval','load_offline','installation_details'].includes(file.workflow_step)));
  }
  if (value === 'accounts_pending') return !!file.accounts_pending;
  if (value === 'accounts_done') return !!file.accounts_completed;
  if (value === 'portal_pending') return !['Cancelled', 'Completed'].includes(file.file_status) && ['installation_details','subsidy'].includes(file.workflow_step);
  if (value === 'portal_done') return file.file_status === 'Completed';
  if (value === 'installation_pending') return !['Cancelled', 'Completed'].includes(file.file_status) && file.workflow_step === 'installation';
  if (value === 'installation_done') return file.file_status !== 'Cancelled' && Number(file.current_stage) > 6;
  if (value === 'completed') return file.file_status === 'Completed';
  if (value === 'cancelled') return file.file_status === 'Cancelled';
  if (['Completed', 'Cancelled'].includes(file.file_status)) return false;
  if (value === 'all') return true;
  if (value === 'approval') return file.awaiting_approval;
  return !file.awaiting_approval && file.track === value;
};
export default function WebOperationsWorkspace({
  analytics = false,
  documentsOnly = false
}) {
  const [data, setData] = useState({
      files: []
    }),
    [documents, setDocuments] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const installationOnly = data.role === 'Installation Lead';
  const portalOnly = data.role === 'Portal Entry';
  const accountsOnly = data.role === 'Accounts';
  const fieldOnly = data.role === 'Back Office Field';
  const loanOnly = data.role === 'Loan Officer';
  const onlineOnly = data.role === 'Back Office Online';
  const submissionSections = accountsOnly ? accountsSections : onlineOnly ? onlineSections : portalOnly ? portalSections : installationOnly ? installationSections : loanOnly ? loanSections : fieldSections;
  const submissionOnly = fieldOnly || loanOnly || portalOnly || installationOnly || onlineOnly || accountsOnly;
  const taskOnly = installationOnly || portalOnly || accountsOnly || submissionOnly;
  const completedLabel = accountsOnly ? 'Completed / Approved Files' : portalOnly ? 'Online Installation Completed' : 'Completed projects';
  const pendingTrack = accountsOnly ? 'accounts_pending' : portalOnly ? 'portal_pending' : 'installation_pending';
  const doneTrack = accountsOnly ? 'accounts_done' : portalOnly ? 'portal_done' : 'installation_done';
  const pendingLabel = accountsOnly ? 'Pending Files' : portalOnly ? 'Online Installation Pending' : 'Installation Pending';
  const requestedTrack = data.is_admin && searchParams.get('track') === 'solar' ? 'stage_solar_online' : searchParams.get('track');
  const track = submissionOnly ? (submissionSections.some(([key])=>key===requestedTrack) ? requestedTrack : submissionSections[0][0]) : taskOnly ? ([pendingTrack, doneTrack].includes(requestedTrack) ? requestedTrack : pendingTrack) : requestedTrack || (searchParams.get('filter') === 'load_extension' ? 'load' : 'all');
  const setTrack = value => setSearchParams({
    track: value
  });
  const [status, setStatus] = useState('active'),
    [search, setSearch] = useState(''),
    [desk, setDesk] = useState('mine');
  const [fileId, setFileId] = useState(null),
    [fileBranch, setFileBranch] = useState(null),
    [preview, setPreview] = useState(null),
    [page, setPage] = useState(0);
  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    if (!silent) setError('');
    try {
      const queue = await getWebQueue();
      setData(queue);
      if (documentsOnly) setDocuments((await getWebDocuments()).documents);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load operations.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [documentsOnly]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial API load
    load();
  }, [load]);
  useEffect(() => {
    if (!accountsOnly) return;
    const refreshPayments = () => { if (!document.hidden) load({silent:true}); };
    const timer = window.setInterval(refreshPayments,30000);
    window.addEventListener('focus',refreshPayments);
    return () => { window.clearInterval(timer);window.removeEventListener('focus',refreshPayments); };
  }, [accountsOnly,load]);
  const active = data.files.filter(file => !['Completed', 'Cancelled'].includes(file.file_status));
  const stats = data.is_admin ? adminDashboardCards.map(([filter,label,owner])=>({filter,label,owner,value:data.files.filter(file=>matchesAdminSection(file,filter)).length,icon:filter==='completed'?<FactCheckOutlined />:<FolderOutlined />,color:filter==='completed'?'#047857':'#005BAC'})) : submissionOnly ? submissionSections.map(([filter,label])=>({filter,label,value:data.files.filter(file=>matchesTrack(file,filter)).length,icon:filter.endsWith('_done') ? <FactCheckOutlined /> : <FolderOutlined />,color:filter.endsWith('_done') ? '#047857' : '#b45309'})) : taskOnly ? [{
    label: pendingLabel, value: data.files.filter(file => matchesTrack(file, pendingTrack)).length,
    icon: <SolarPowerOutlined />, color: '#b45309', filter: pendingTrack
  }, {
    label: completedLabel, value: data.files.filter(file => matchesTrack(file, doneTrack)).length,
    icon: <FactCheckOutlined />, color: '#047857', filter: doneTrack
  }] : [{
    label: 'Awaiting approval',
    value: active.filter(file => file.awaiting_approval).length,
    icon: <FactCheckOutlined />,
    color: '#1d4ed8',
    filter: 'approval'
  }, {
    label: 'Load extension',
    value: active.filter(file => !file.awaiting_approval && file.track === 'load').length,
    icon: <ElectricBoltOutlined />,
    color: '#b45309',
    filter: 'load'
  }, {
    label: 'Solar installation',
    value: active.filter(file => !file.awaiting_approval && file.track === 'solar').length,
    icon: <SolarPowerOutlined />,
    color: '#047857',
    filter: 'solar'
  }, {
    label: 'Completed projects',
    value: data.files.filter(file => file.file_status === 'Completed').length,
    icon: <FolderOutlined />,
    color: '#16A34A',
    filter: 'completed'
  }, ...(data.role === 'Back Office Online' ? [{
    label: 'Loan Pending',
    value: active.filter(file => !file.awaiting_approval && file.assigned_role === 'Loan Officer').length,
    icon: <AccountBalanceOutlined />,
    color: '#7c3aed',
    filter: 'all',
    desk: 'Loan Officer'
  }] : [])];
  const selectedPerson = data.desk_users?.find(person=>`person:${person.id}`===desk);
  const filtered = useMemo(() => data.files.filter(file => {
    if (!(data.is_admin ? matchesAdminSection(file,track) : matchesTrack(file, track)) && !(track === 'all' && selectedPerson?.role_name === 'Accounts' && Number(file.pending_payments)>0 && file.file_status !== 'Cancelled')) return false;
    if (track !== 'all' && !submissionOnly && !['cancelled', 'completed', 'installation_done', 'portal_done', 'accounts_done'].includes(track)) {
      if (status === 'hold' && file.file_status !== 'On Hold') return false;
      if (status === 'active' && file.file_status !== 'Active' && !accountsOnly) return false;
    }
    if (desk === 'mine' && !data.is_admin && !taskOnly && file.assigned_role !== data.role) return false;
    if (selectedPerson ? !(file.assigned_role === selectedPerson.role_name || selectedPerson.role_name === 'Accounts' && Number(file.pending_payments)>0) : desk !== 'mine' && desk !== 'all' && file.assigned_role !== desk) return false;
    const needle = search.toLowerCase().trim();
    return !needle || [file.file_number, file.customer_name, file.phone_number, file.stage_name, file.aen_office].some(value => String(value || '').toLowerCase().includes(needle));
  }).sort((a,b)=>data.is_admin ? adminFileOrder(a)-adminFileOrder(b) || Number(b.id)-Number(a.id) : 0), [data, track, status, search, desk, taskOnly, accountsOnly, submissionOnly, selectedPerson]);
  const deskNames = [...new Set(data.files.map(file => file.assigned_role).filter(Boolean))];
  const workload = data.is_admin ? (data.desk_users || []).map(person=>({...person,label:person.full_name,count:person.pending_count,value:`person:${person.id}`})) : deskNames.map(name=>({label:name,role_name:name,count:active.filter(file=>file.assigned_role===name).length,value:name}));
  const choosePerson = value => { setDesk(value);setTrack('all');setStatus('all');setPage(0); };
  const docs = documents.filter(doc => !search || [doc.customer_name, doc.file_number, doc.doc_type, doc.original_filename].some(value => String(value || '').toLowerCase().includes(search.toLowerCase())));
  const tabs = data.is_admin ? adminFileSections : submissionOnly ? submissionSections.map(([key,label])=>[key,label]) : taskOnly ? [[pendingTrack, pendingLabel], [doneTrack, completedLabel]] : [['all', 'All files'], ['solar', 'Solar installation'], ['load', 'Load extension'], ...(data.is_admin ? [['approval', 'Admin approval']] : []), ['completed', 'Completed'], ...(data.is_admin ? [['cancelled', 'Cancel logs']] : [])];
  const resetFilters = () => {
    setSearch('');
    setDesk('mine');
    setStatus(data.is_admin ? 'all' : 'active');
    if (data.is_admin) setTrack('all');
    setPage(0);
  };
  const hasFilters = !!search || desk !== 'mine' || status !== 'active';
  const pageSize = 20;
  const visiblePage = Math.min(page, Math.max(0, Math.ceil((documentsOnly ? docs.length : filtered.length) / pageSize) - 1));
  const selectTrack = value => {
    setTrack(value);
    setPage(0);
  };
  return <ThemeProvider theme={operationsTheme}>
    <Box sx={{
      width: '100%',
      minWidth: 0,
      p: 1.5,
      backgroundColor: '#F8FAFC',
      color: '#0F172A'
    }}>
      <Box sx={{
        display: 'flex',
        flexDirection: {
          xs: 'column',
          sm: 'row'
        },
        alignItems: {
          xs: 'stretch',
          sm: 'center'
        },
        justifyContent: 'space-between',
        gap: 2,
        mb: 2.5
      }}>
        <Box sx={{
          minWidth: 0
        }}><Box sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            flexWrap: 'wrap'
          }}>
          <Typography variant="h4">{documentsOnly ? 'Project Documents' : analytics ? 'Operations Overview' : 'Back-Office Operations'}</Typography>
          <Chip label={`${documentsOnly ? documents.length : data.files.length} ${documentsOnly ? 'documents' : 'files'}`} sx={{
              height: 22,
              color: '#0369A1',
              backgroundColor: '#E0F2FE',
              border: '1px solid #BAE6FD'
            }} />
        </Box><Typography variant="body2" sx={{
            color: 'text.secondary',
            mt: .5
          }}>{taskOnly ? (loanOnly ? 'Manage your first and second installment loan files.' : fieldOnly ? 'Manage your load, solar submission, work completion and meter tasks.' : accountsOnly ? 'Track files awaiting Accounts approval and completed checks.' : portalOnly ? 'Manage your portal tasks and completed work.' : 'Manage your installation tasks and completed work.') : 'Manage approvals, department handoffs and project completion.'}</Typography></Box>
        <Box sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          flexShrink: 0
        }}><Chip variant="outlined" label={data.is_admin ? 'Super Admin' : data.role || 'Operations'} /><Button variant="outlined" startIcon={<RefreshRounded sx={{
            fontSize: 17
          }} />} onClick={load} disabled={loading} sx={{
            height: 38,
            backgroundColor: '#fff',
            color: '#0B3A63'
          }}>Refresh</Button></Box>
      </Box>
      {error && <Alert severity="error" sx={{
        mb: 2
      }}>{error}</Alert>}
      {!documentsOnly && <Box sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: data.is_admin ? '1fr' : 'repeat(2,minmax(0,1fr))',
          sm: 'repeat(2,minmax(0,1fr))',
          lg: `repeat(${data.is_admin || fieldOnly ? 4 : stats.length},minmax(0,1fr))`
        },
        gap: 2,
        mb: 2.5
      }}>
        {stats.map(stat => <Paper component="button" type="button" elevation={0} key={stat.label} onClick={() => {
          selectTrack(stat.filter);
          setStatus('all');
          setDesk(stat.desk || 'all');
        }} sx={{
          ...operationsCard,
          p: 2,
          textAlign: 'left',
          cursor: 'pointer',
          minWidth: 0,
          fontFamily: 'inherit',
          '&:hover': {
            borderColor: '#94A3B8'
          },
          '&:focus-visible': {
            outline: '2px solid #005BAC',
            outlineOffset: 2
          }
        }}>
          <Box sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            mb: 1.5
          }}><Box sx={{
              width: 32,
              height: 32,
              display: 'grid',
              placeItems: 'center',
              borderRadius: '8px',
              backgroundColor: '#F1F5F9',
              color: stat.color,
              flexShrink: 0,
              '& svg': {
                fontSize: 18
              }
            }}>{stat.icon}</Box><Typography sx={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#64748B',
              lineHeight: 1.5
            }}>{stat.label}{stat.owner && <Box component="span" sx={{display:'block',mt:.5,color:'#0B3A63',fontWeight:700}}>{stat.owner}</Box>}</Typography></Box>
          <Typography sx={{
            fontSize: '1.75rem',
            lineHeight: 1.1,
            fontWeight: 800,
            color: '#0B3A63',
            fontVariantNumeric: 'tabular-nums'
          }}>{stat.value}</Typography>
        </Paper>)}
      </Box>}
      {analytics && !taskOnly && <Box sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          md: '1fr 1fr'
        },
        gap: 2,
        mb: 2.5
      }}>
        <Paper elevation={0} sx={{
          ...operationsCard,
          p: 2.5
        }}><Typography variant="h6" sx={{
            mb: 2
          }}>{data.is_admin ? 'Pending files by person' : 'Desk workload'}</Typography>{workload.map(person => {
            const count = person.count;
            return <Box component="button" type="button" key={person.value} onClick={()=>choosePerson(person.value)} sx={{
              display:'block',width:'100%',p:1,border:0,borderRadius:'6px',backgroundColor:desk===person.value?'#EFF6FF':'transparent',textAlign:'left',cursor:'pointer',fontFamily:'inherit',
              '&:hover':{backgroundColor:'#F1F5F9'},'&:focus-visible':{outline:'2px solid #005BAC'},
              mb: 1.25
            }}><Box sx={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 2,
                mb: .75
              }}><Box><Typography variant="body2" sx={{fontWeight:650}}>{person.label}</Typography><Typography variant="caption" sx={{color:"text.secondary"}}>{person.role_name}</Typography></Box><Typography variant="body2" sx={{
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums'
                }}>{count}</Typography></Box><Box sx={{
                height: 5,
                backgroundColor: '#F1F5F9',
                borderRadius: 4
              }}><Box sx={{
                  height: '100%',
                  width: `${active.length ? count / active.length * 100 : 0}%`,
                  backgroundColor: '#005BAC',
                  borderRadius: 4
                }} /></Box></Box>;
          })}</Paper>
        <Paper elevation={0} sx={{
          ...operationsCard,
          p: 2.5
        }}><Typography variant="h6" sx={{
            mb: 2
          }}>Payment overview</Typography>{[['Project value', data.files.reduce((sum, file) => sum + Number(file.total_project_cost), 0)], ['Verified received', data.files.reduce((sum, file) => sum + Number(file.total_paid || 0), 0)], ['Pending verification', data.files.reduce((sum, file) => sum + Number(file.pending_payments || 0), 0)]].map(([label, value]) => <Box key={label} sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            py: 1.5,
            borderBottom: '1px solid #EDF1F5'
          }}><Typography variant="body2" sx={{
              color: 'text.secondary'
            }}>{label}</Typography><Typography sx={{
              fontWeight: 750,
              fontSize: '1rem',
              fontVariantNumeric: 'tabular-nums'
            }}>{currency(value)}</Typography></Box>)}<Typography variant="caption" sx={{
            display: 'block',
            color: 'text.secondary',
            mt: 2
          }}>Payments are entered manually and verified individually by Accounts.</Typography></Paper>
      </Box>}
      {selectedPerson && <Alert severity="info" sx={{mb:2}}>{selectedPerson.full_name}: {selectedPerson.pending_count} pending files, including on hold.{selectedPerson.shared_desk ? ' This role has a shared queue.' : ''}</Alert>}
      <Paper elevation={0} sx={{
        ...operationsCard,
        overflow: 'hidden',
        minWidth: 0
      }}>
        {!documentsOnly && <Tabs value={track} onChange={(_, value) => selectTrack(value)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile aria-label="Project workflow sections" sx={{
          px: 1,
          borderBottom: '1px solid #E2E8F0'
        }}>{tabs.map(([value, label]) => <Tab key={value} value={value} label={<Box sx={{
            display: 'flex',
            alignItems: 'center',
            gap: .75,
            whiteSpace: 'nowrap'
          }}>{label}<Box component="span" sx={{
              fontSize: '0.625rem',
              fontWeight: 700,
              backgroundColor: track === value ? '#E0F2FE' : '#F1F5F9',
              color: track === value ? '#005BAC' : '#64748B',
              borderRadius: '4px',
              px: .75,
              py: .1
            }}>{data.files.filter(file => data.is_admin ? matchesAdminSection(file,value) : matchesTrack(file,value)).length}</Box></Box>} />)}</Tabs>}
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: documentsOnly ? '1fr' : {
            xs: '1fr',
            sm: 'minmax(0,1fr) minmax(0,1fr)',
            lg: !['completed', 'cancelled', 'installation_done', 'portal_done', 'accounts_done'].includes(track) ? 'minmax(200px,1fr) 210px 140px 38px' : 'minmax(200px,1fr) 210px 38px'
          },
          alignItems: 'end',
          gap: 1.5,
          p: 2.25,
          borderBottom: '1px solid #E2E8F0'
        }}>
          <Box sx={{
            minWidth: 0,
            gridColumn: {
              sm: '1 / -1',
              lg: 'auto'
            }
          }}><FilterLabel>Search</FilterLabel><TextField fullWidth placeholder={documentsOnly ? 'Search documents or customer' : 'Search customer, file or phone'} value={search} onChange={event => {
              setSearch(event.target.value);
              setPage(0);
            }} slotProps={{
              htmlInput: {
                'aria-label': 'Search projects'
              },
              input: {
                startAdornment: <InputAdornment position="start"><SearchRounded sx={{
                    fontSize: 18,
                    color: '#94A3B8'
                  }} /></InputAdornment>
              }
            }} /></Box>
          {!documentsOnly && <><Box sx={{
              minWidth: 0
            }}><FilterLabel>{data.is_admin ? 'Assigned person' : 'Assigned desk'}</FilterLabel><TextField select fullWidth value={desk} onChange={event => {
                if (data.is_admin) choosePerson(event.target.value);
                else {setDesk(event.target.value);setPage(0);}
              }} slotProps={{
                select: {
                  'aria-label': data.is_admin ? 'Assigned person' : 'Assigned desk',
                  renderValue: data.is_admin ? value => {
                    const person = data.desk_users?.find(item=>`person:${item.id}`===value);
                    return person ? `${person.full_name} | ${person.pending_count} pending` : value==='mine' ? 'All people' : 'All accessible files';
                  } : undefined
                }
              }}><MenuItem value="mine">{data.is_admin ? 'All people' : taskOnly ? 'All my task files' : 'My tasks'}</MenuItem><MenuItem value="all">All accessible files</MenuItem>{data.is_admin ? (data.desk_users || []).map(person=><MenuItem key={person.id} value={`person:${person.id}`}>{person.full_name} ({person.role_name}) | {person.pending_count} pending</MenuItem>) : deskNames.map(name => <MenuItem key={name} value={name}>{name}</MenuItem>)}</TextField></Box>
          {track !== 'all' && !['completed', 'cancelled', 'installation_done', 'portal_done', 'accounts_done'].includes(track) && <Box sx={{
              minWidth: 0
            }}><FilterLabel>Status</FilterLabel><TextField select fullWidth value={status} onChange={event => {
                setStatus(event.target.value);
                setPage(0);
              }} slotProps={{
                select: {
                  'aria-label': 'Project status'
                }
              }}><MenuItem value="active">Active</MenuItem><MenuItem value="hold">On hold</MenuItem><MenuItem value="all">All statuses</MenuItem></TextField></Box>}
          <Button aria-label="Reset filters" title="Reset filters" variant="outlined" disabled={!hasFilters} onClick={resetFilters} sx={{
              minWidth: 38,
              width: 38,
              height: 40,
              p: 0,
              color: '#64748B'
            }}><FilterListOffOutlined sx={{
                fontSize: 18
              }} /></Button></>}
        </Box>
        <TableContainer sx={{
          overflowX: 'auto'
        }}><Table size="small" aria-label={documentsOnly ? 'Project documents' : 'Project operations queue'} sx={{
            minWidth: documentsOnly ? 600 : 850,
            tableLayout: 'fixed'
          }}>
          <TableHead><TableRow>{(documentsOnly ? ['DOCUMENT', 'CUSTOMER / FILE', 'UPLOADED', 'ACTION'] : ['PROJECT / CUSTOMER', 'CURRENT STAGE', data.is_admin ? 'ASSIGNED PERSON' : 'ASSIGNED DESK', 'STATUS', 'ACTION']).map((label, index) => <TableCell key={label} sx={{
                  width: documentsOnly ? ['35%', 'auto', '20%', 110][index] : ['25%', 'auto', 170, 110, 130][index]
                }}>{label}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {loading ? Array.from({
                length: 3
              }, (_, row) => <TableRow key={row}>{Array.from({
                  length: documentsOnly ? 4 : 5
                }, (_, cell) => <TableCell key={cell}><Skeleton height={20} width={cell === 0 ? '75%' : '85%'} /><Skeleton height={14} width="55%" /></TableCell>)}</TableRow>) : documentsOnly ? docs.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map(doc => <TableRow hover key={doc.id}><TableCell><Typography sx={{
                    fontWeight: 650
                  }}>{doc.doc_type}</Typography><Typography variant="caption" sx={{
                    display: 'block',
                    color: 'text.secondary',
                    overflowWrap: 'anywhere'
                  }}>{doc.original_filename}</Typography></TableCell><TableCell><Typography sx={{
                    fontWeight: 600
                  }}>{doc.customer_name}</Typography><Typography variant="caption" sx={{
                    display: 'block',
                    color: 'text.secondary'
                  }}>{doc.file_number}</Typography></TableCell><TableCell><Typography variant="caption" sx={{
                    color: 'text.secondary'
                  }}>{doc.created_at ? new Date(doc.created_at).toLocaleDateString('en-IN') : '-'}</Typography></TableCell><TableCell><Button size="small" startIcon={<VisibilityOutlined sx={{
                    fontSize: 16
                  }} />} onClick={() => setPreview(doc)}>View</Button></TableCell></TableRow>) : filtered.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map(file => <TableRow hover key={file.id}>
              <TableCell><Typography title={file.customer_name} sx={{
                    fontWeight: 700,
                    color: '#0B3A63',
                    overflowWrap: 'anywhere'
                  }}>{file.customer_name}</Typography><Typography variant="caption" sx={{
                    display: 'block',
                    color: 'text.secondary',
                    mt: .4,
                    fontVariantNumeric: 'tabular-nums'
                  }}>{file.file_number}</Typography><Typography variant="caption" sx={{
                    display: 'block',
                    color: 'text.secondary',
                    fontVariantNumeric: 'tabular-nums'
                  }}>{file.phone_number}</Typography></TableCell>
              <TableCell><Typography sx={{
                    fontWeight: 600,
                    mb: .4,
                    lineHeight: 1.55
                  }}>{file.stage_name}</Typography><Typography variant="caption" sx={{
                    display: 'block',
                    color: 'text.secondary',
                    lineHeight: 1.7
                  }}>{taskOnly ? (loanOnly ? 'Loan file' : fieldOnly ? 'Field work' : accountsOnly ? 'Accounts' : portalOnly ? 'Portal entry' : 'Installation') : Number(file.is_loan) ? 'Loan' : 'Direct payment'}{file.aen_office ? ` / ${file.aen_office}` : ''}</Typography>{Number(file.pending_payments)>0 && <Chip size="small" color="warning" variant="outlined" label={`${currency(file.pending_payments)} payment verification pending`} sx={{mt:.75,maxWidth:'100%',height:'auto','& .MuiChip-label':{whiteSpace:'normal',py:.25}}} />}{file.sla_deadline && file.file_status === 'Active' && !file.awaiting_approval && <Typography variant="caption" sx={{
                    display: 'block',
                    mt: .35,
                    color: new Date(file.sla_deadline) < new Date() ? '#D97706' : 'text.secondary',
                    fontVariantNumeric: 'tabular-nums'
                  }}>Due: {new Date(file.sla_deadline).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}</Typography>}{track === 'cancelled' && <Typography variant="caption" sx={{
                    display: 'block',
                    color: 'error.main',
                    mt: .5
                  }}>{file.latest_remarks}</Typography>}</TableCell>
              <TableCell><Typography variant="body2" sx={{
                    fontWeight: 500,
                    color: '#475569'
                  }}>{file.assigned_person_names || file.assigned_role}</Typography>{file.assigned_person_names && <Typography variant="caption" sx={{display:'block',color:'text.secondary'}}>{file.assigned_role}</Typography>}</TableCell>
              <TableCell><StatusBadge value={file.file_status} /></TableCell><TableCell><Button size="small" variant="outlined" onClick={() => { setFileId(file.id); setFileBranch(track === 'loan_tracking' || track === 'online_loan_pending' ? 'loan' : null); }} endIcon={<ArrowForwardRounded sx={{
                    fontSize: 15
                  }} />} sx={{
                    minWidth: 88,
                    height: 32,
                    minHeight: 32,
                    px: 1.2
                  }}>Open file</Button></TableCell>
            </TableRow>)}
            {!loading && !(documentsOnly ? docs : filtered).length && <TableRow><TableCell colSpan={documentsOnly ? 4 : 5} sx={{
                  py: 5,
                  textAlign: 'center'
                }}><FolderOutlined sx={{
                    fontSize: 32,
                    color: '#94A3B8',
                    mb: 1
                  }} /><Typography sx={{
                    fontWeight: 650
                  }}>No matching {documentsOnly ? 'documents' : 'files'}</Typography><Typography variant="body2" sx={{
                    color: 'text.secondary',
                    mt: .5,
                    mb: 1.5
                  }}>Choose another section or clear the filters.</Typography><Button onClick={resetFilters} variant="outlined">Clear filters</Button></TableCell></TableRow>}
          </TableBody>
        </Table></TableContainer>
        <TablePagination component="div" count={documentsOnly ? docs.length : filtered.length} page={visiblePage} rowsPerPage={pageSize} rowsPerPageOptions={[20]} onPageChange={(_, value) => setPage(value)} sx={{
          borderTop: '1px solid #E2E8F0',
          '.MuiTablePagination-toolbar': {
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            gap: 1
          },
          '.MuiTablePagination-spacer': {
            flex: '1 1 auto'
          }
        }} />
      </Paper>
      <WebFileWorkspace open={!!fileId} fileId={fileId} branch={fileBranch} onClose={() => { setFileId(null); setFileBranch(null); }} onChanged={load} />
      <DocumentPreview document={preview} onClose={() => setPreview(null)} />
    </Box>
  </ThemeProvider>;
}
function FilterLabel({
  children
}) {
  return <Typography sx={{
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: '#64748B',
    mb: .6,
    textTransform: 'uppercase'
  }}>{children}</Typography>;
}
function StatusBadge({
  value
}) {
  const colors = value === 'Completed' ? ['#166534', '#DCFCE7'] : value === 'On Hold' ? ['#92400E', '#FEF3C7'] : value === 'Cancelled' ? ['#991B1B', '#FEE2E2'] : ['#0369A1', '#E0F2FE'];
  return <Chip label={value} size="small" sx={{
    color: colors[0],
    backgroundColor: colors[1],
    height: 23,
    fontSize: '0.6875rem',
    whiteSpace: 'nowrap'
  }} />;
}
