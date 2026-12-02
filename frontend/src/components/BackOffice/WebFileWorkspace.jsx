import { ThemeProvider } from "@mui/material/styles";
import { operationsTheme } from "./operationsTheme";
import { printDocument } from '../../utils/printDocument';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { CloseRounded, VisibilityOutlined, UploadFileOutlined, CheckCircleOutlineRounded, ReceiptLongOutlined } from '@mui/icons-material';
import { deleteWebProject, getWebFile, getWebLeadFile, actOnWebFile, addWebPayment, verifyWebPayment, cancelWebPayment, uploadWebDocument, viewWebDocument, addWebExpense, clearWebExpense } from '../../services/webWorkflowService';
import ReceiptPrintModal from './ReceiptPrintModal';
import ProjectSummaryTable, { DetailRow } from './ProjectSummaryTable';
const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
}).format(Number(value) || 0);
const date = value => value ? new Date(value).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata'
}) : '-';
const errorText = error => error.response?.data?.message || error.message || 'Please try again.';
const panel = {
  p: { xs:2, sm:2.5 },
  border: '1px solid #e2e8f0',
  borderRadius: '10px',
  bgcolor: '#fff'
};
export function DocumentPreview({
  document,
  onClose
}) {
  const [preview, setPreview] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true,
      objectUrl;
    if (document) viewWebDocument(document.id).then(result => {
      objectUrl = result.url;
      if (active) setPreview(result);else URL.revokeObjectURL(objectUrl);
    }).catch(err => {
      if (active) setError(errorText(err));
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setPreview(null);
      setError('');
    };
  }, [document]);
  return <Dialog open={!!document} onClose={onClose} fullWidth sx={{
    maxWidth: "lg"
  }}>
    <DialogTitle>{document?.doc_type || 'Document'}<IconButton aria-label="Close document preview" onClick={onClose} sx={{
        float: 'right'
      }}><CloseRounded /></IconButton></DialogTitle>
    <DialogContent>{error ? <Alert severity="error">{error}</Alert> : !preview ? <CircularProgress /> : preview.type?.startsWith('image/') ? <Box component="img" src={preview.url} alt={document?.original_filename || document?.doc_type || 'Document'} sx={{
        width: '100%',
        maxHeight: '75vh',
        objectFit: 'contain'
      }} /> : <Box component="iframe" title="Document preview" src={preview.url} sx={{
        width: '100%',
        height: '72vh',
        border: 0
      }} />}</DialogContent>
    {preview && <DialogActions><Button component="a" href={preview.url} download={document?.original_filename || 'document'}>Download</Button></DialogActions>}
  </Dialog>;
}
function PaymentForm({
  onSave,
  busy
}) {
  const [form, setForm] = useState({
    amount: '',
    payment_mode: '',
    payment_stage: 'Pre-Install',
    reference_number: '',
    bank_name: ''
  });
  const field = key => event => setForm({
    ...form,
    [key]: event.target.value
  });
  return <Box component="form" onSubmit={async event => {
    event.preventDefault();
    if (await onSave(form)) setForm({
      ...form,
      amount: '',
      reference_number: '',
      bank_name: ''
    });
  }} sx={panel}>
    <Typography sx={{
      fontWeight: 750,
      mb: 2
    }}>Record a payment</Typography>
    <Box sx={{
      display: 'grid',
      gridTemplateColumns: {
        xs: '1fr',
        sm: '1fr 1fr'
      },
      gap: 2
    }}>
      <TextField required label="Amount" type="number" value={form.amount} onChange={field('amount')} slotProps={{
        htmlInput: {
          min: '0.01',
          step: '0.01'
        }
      }} />
      <TextField required select label="Payment mode" value={form.payment_mode} onChange={field('payment_mode')}><MenuItem value="" disabled>Select mode</MenuItem>{['Cash', 'QR', 'Online', 'NEFT', 'Cheque'].map(mode => <MenuItem key={mode} value={mode}>{mode}</MenuItem>)}</TextField>
      <TextField select label="Payment stage" value={form.payment_stage} onChange={field('payment_stage')}>{['Initial Advance', 'Pre-Install', 'Post-Install', 'Final Settlement'].map(stage => <MenuItem key={stage} value={stage}>{stage}</MenuItem>)}</TextField>
      <TextField label="Reference / cheque number" value={form.reference_number} onChange={field('reference_number')} />
      <TextField label="Bank name" value={form.bank_name} onChange={field('bank_name')} />
    </Box><Button type="submit" variant="contained" disabled={busy} sx={{
      mt: 2
    }}>Submit payment to Accounts</Button>
  </Box>;
}
function ExpenseForm({
  onSave,
  busy
}) {
  const [form, setForm] = useState({
    expense_category: '',
    amount: '',
    description: ''
  });
  return <Box component="form" onSubmit={async event => {
    event.preventDefault();
    if (await onSave(form)) setForm({
      ...form,
      amount: '',
      description: ''
    });
  }} sx={panel}>
    <Typography sx={{
      fontWeight: 750,
      mb: 2
    }}>Record project expense</Typography><Stack spacing={2}>
    <TextField required select label="Category" value={form.expense_category} onChange={event => setForm({
        ...form,
        expense_category: event.target.value
      })}>{['Civil Material Cost', 'JVVNL Expense', 'Other Expense', 'Sales Incentive'].map(category => <MenuItem key={category} value={category}>{category}</MenuItem>)}</TextField>
    <TextField required label="Amount" type="number" value={form.amount} onChange={event => setForm({
        ...form,
        amount: event.target.value
      })} slotProps={{
        htmlInput: {
          min: '0.01',
          step: '0.01'
        }
      }} />
    <TextField label="Description" value={form.description} onChange={event => setForm({
        ...form,
        description: event.target.value
      })} />
    <Button variant="outlined" type="submit" disabled={busy}>Add expense</Button></Stack>
  </Box>;
}
export default function WebFileWorkspace({
  open,
  onClose,
  fileId,
  leadId,
  branch,
  onChanged,
  onInitProjectFile,
  initialTab = 0
}) {
  const [data, setData] = useState(null),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [tab, setTab] = useState(0),
    [preview, setPreview] = useState(null);
  const [action, setAction] = useState({}),
    [receipt, setReceipt] = useState(null),
    [reasonAction, setReasonAction] = useState(''),
    [reason, setReason] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteOpen,setDeleteOpen] = useState(false), [deleteConfirmation,setDeleteConfirmation] = useState('');
  const [paymentCancel, setPaymentCancel] = useState(null), [paymentCancelReason, setPaymentCancelReason] = useState('');
  const permanentlyDelete = async () => {
    setBusy(true); setError('');
    try { await deleteWebProject(data.file.id,{confirm_file_number:deleteConfirmation,version:data.file.version}); setDeleteOpen(false); onChanged?.(); onClose(); } catch(err) { setError(errorText(err)); } finally { setBusy(false); }
  };
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = fileId ? await getWebFile(fileId, branch) : await getWebLeadFile(leadId);
      setData(result);
      if (result.accounts_only && Number(result.pending_verification)>0) setTab(2);
      setError('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [fileId, leadId, branch]);
  // Reset local draft state when opening a project; subsequent updates come from API responses.
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initialize the opened file draft
      setData(null);
      setError('');
      setNotice('');
      setTab(initialTab);
      setAction({});
      setReasonAction('');
      setDeleteOpen(false); setDeleteConfirmation('');
      setPaymentCancel(null); setPaymentCancelReason('');
      setReason('');
      load();
    }
  }, [open, load, initialTab]);
  const refresh = async () => {
    await load();
    onChanged?.();
  };
  const run = async operation => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await operation();
      await refresh();
      setNotice('Saved successfully.');
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const file = data?.file,
    current = data?.current;
  const portalOnly = !!data?.portal_only;
  const accountsOnly = !!data?.accounts_only;
  const fieldOnly = !!data?.field_only;
  const loanOnly = !!data?.loan_only;
  const ownTracking = accountsOnly || !!data?.installation_only || portalOnly || fieldOnly || loanOnly;
  const taskOnly = !!data?.installation_only || portalOnly || fieldOnly || loanOnly;
  const stageDocs = data?.documents.filter(doc => doc.workflow_step === current?.key) || [];
  const submitAction = async (name, remarks = '') => {
    const ok = await run(() => actOnWebFile(file.id, {
      ...action,
      installation_team: action.installation_team ?? file.installation_team,
      version: Number(file.version),
      action: name,
      remarks,
      document_id: action.document_id || stageDocs[0]?.id,
      ...(branch ? { branch } : {})
    }));
    if (ok) {
      setAction({});
      setReasonAction('');
      setDeleteOpen(false); setDeleteConfirmation('');
      setReason('');
    }
  };
  const upload = async (event, proof, documentType = 'Other') => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    const ok = await run(async () => {
      const result = await uploadWebDocument(file.id, selected, proof || current.requiredDocuments?.includes(documentType) ? current.key : null, documentType);
      if (proof) setAction(previous => ({
        ...previous,
        document_id: result.document_id
      }));
    });
    if (!ok) return;
  };
  const setField = key => event => setAction(previous => ({
    ...previous,
    [key]: event.target.value
  }));
  return <ThemeProvider theme={operationsTheme}><><Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="lg" slotProps={{
        paper: {
          sx: {
            borderRadius: '12px',
          maxHeight: 'calc(100dvh - 32px)',
          margin: { xs:'12px',sm:'24px' },
          width: { xs:'calc(100% - 24px)',sm:'calc(100% - 48px)' },
            bgcolor: '#f6f8fc'
          }
        }
      }}>
    <DialogTitle component="div" sx={{
          px: 3,
          py: 2.5,
          bgcolor: '#fff',
          borderBottom: '1px solid #e2e8f0'
        }}>
      <Stack direction="row" sx={{
            justifyContent: "space-between",
            alignItems: "start"
          }}><Box><Typography variant="overline" sx={{
                color: "primary.main"
              }}>PROJECT WORKSPACE / {file?.file_number || 'Loading'}</Typography><Typography variant="h5" sx={{
                fontWeight: 800
              }}>{file?.customer_name || 'Project details'}</Typography><Typography variant="body2" sx={{
                color: "text.secondary"
              }}>{file?.phone_number} {file?.aen_office && ` | ${file.aen_office}`}</Typography></Box><IconButton aria-label="Close workspace" disabled={busy} onClick={onClose}><CloseRounded /></IconButton></Stack>
      {file && <Stack direction="row" sx={{
            gap: 1,
            mt: 1.5,
            flexWrap: "wrap"
          }}><Chip size="small" label={file.file_status} color={file.file_status === 'Completed' ? 'success' : file.file_status === 'Cancelled' ? 'error' : 'primary'} /><Chip size="small" variant="outlined" label={file.awaiting_approval ? 'Awaiting admin approval' : file.track === 'load' ? 'Load Extension' : 'Solar Installation'} />{!taskOnly && <Chip size="small" variant="outlined" label={Number(file.is_loan) ? 'Loan case' : 'Direct payment'} />}</Stack>}
    </DialogTitle>
    <DialogContent sx={{
          p: 0
        }}>
      {loading && !data && <Box sx={{
            p: 5,
            textAlign: "center"
          }}><CircularProgress /></Box>}
      <Box sx={{
            px: 3,
            pt: 2
          }}>{error && <Alert severity="error" sx={{
              mb: 2
            }}>{error}</Alert>}{notice && <Alert severity="success" sx={{
              mb: 2
            }}>{notice}</Alert>}{!data && error && onInitProjectFile && <Button onClick={onInitProjectFile}>Create project file</Button>}</Box>
      {data && <><Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{
              px: 2,
              bgcolor: '#fff'
            }}>{[['Overview & action',0], [ownTracking ? 'My task tracking' : 'Full tracking',1], ...(!taskOnly ? [['Payments & expenses',2]] : []), ['Documents',3], ['Activity log',4]].map(([label,value]) => <Tab key={value} value={value} label={label} />)}</Tabs>
      <Box sx={{
              p: {
                xs: 2,
                sm: 3
              }
            }}>
      {tab === 0 && <Stack spacing={2.5}>
        <Box sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    md: 'minmax(0,1fr) minmax(0,1.2fr)'
                  },
                  gap: 2.5
                }}>
          <Box sx={panel}><Typography variant="overline" sx={{
                      color: "primary.main"
                    }}>CURRENT DESK</Typography><Typography variant="h6" sx={{
                      fontWeight: 800
                    }}>{taskOnly && file.file_status === 'Completed' ? (loanOnly ? 'Loan file submitted' : fieldOnly ? 'Field task submitted' : portalOnly ? 'Portal task completed' : 'Installation completed') : current.name}</Typography><Typography sx={{
                      color: "text.secondary",
                      mt: .5
                    }}>{current.role}</Typography>
            {!['Cancelled', 'Completed'].includes(file.file_status) && file.can_act && <Stack spacing={2} sx={{
                      mt: 3
                    }}>
              {current.team && <TextField label="Installation team" required value={action.installation_team ?? file.installation_team ?? ''} onChange={setField('installation_team')} />}
              {!portalOnly && current.pdf && <><TextField multiline minRows={2} label="Panel serial numbers / portal reference" value={action.panel_serial_numbers || ''} onChange={setField('panel_serial_numbers')} /><Typography variant="body2" sx={{
                          color: "text.secondary"
                        }}>Upload the Work Completion PDF prepared from the portal, or prepare a report below.</Typography><Button variant="outlined" onClick={() => setReportOpen(true)}>Prepare work completion report</Button></>}
              {!portalOnly && (current.proof || current.pdf) && <Box><Typography sx={{
                          fontWeight: 650,
                          mb: 1
                        }}>{current.proof || 'Work Completion PDF'} *</Typography><Button component="label" variant="outlined" startIcon={<UploadFileOutlined />} disabled={busy}>Upload {current.pdf ? 'PDF' : 'photo'}<input hidden type="file" accept={current.pdf ? 'application/pdf' : 'image/jpeg,image/png,image/webp'} onChange={event => upload(event, true)} /></Button><Typography variant="caption" sx={{
                          display: "block",
                          mt: .8,
                          color: "text.secondary"
                        }}>Maximum 10 MB / {current.pdf ? 'PDF' : 'JPG, PNG or WebP. Upload your existing photo.'}</Typography>{stageDocs.map(doc => <Button key={doc.id} size="small" startIcon={<VisibilityOutlined />} onClick={() => setPreview(doc)}>View uploaded {current.pdf ? 'PDF' : 'photo'}</Button>)}</Box>}
              {!portalOnly && current.requiredDocuments?.length > 0 && <Stack spacing={1.5}><Typography sx={{ fontWeight: 650 }}>Required slips *</Typography>{current.requiredDocuments.map(documentType => { const uploaded = stageDocs.filter(doc => doc.doc_type === documentType); return <Box key={documentType} sx={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:1, flexWrap:'wrap' }}><Typography variant="body2">{documentType}</Typography><Stack direction="row" spacing={1} alignItems="center">{uploaded.map(doc => <Button key={doc.id} size="small" startIcon={<VisibilityOutlined />} onClick={() => setPreview(doc)}>View</Button>)}<Button component="label" size="small" variant={uploaded.length ? 'text' : 'outlined'} disabled={busy} startIcon={<UploadFileOutlined />}>{uploaded.length ? 'Replace' : 'Upload'}<input hidden type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => upload(event, false, documentType)} /></Button>{uploaded.length > 0 && <Chip size="small" color="success" label="Uploaded" />}</Stack></Box>; })}</Stack>}
              {current.feedback && [['plant_started', 'Plant started?'], ['wifi_connected', 'Connected to Wi-Fi?'], ['customer_explained', 'Everything explained to customer?']].map(([key, label]) => <Box key={key}><TextField fullWidth required select label={label} value={action[key] || ''} onChange={setField(key)}><MenuItem value="" disabled>Select answer</MenuItem><MenuItem value="Yes">Yes</MenuItem><MenuItem value="No">No</MenuItem></TextField>{action[key] === 'No' && <TextField fullWidth required multiline label="Reason for No" value={action[key + '_remark'] || ''} onChange={setField(key + '_remark')} sx={{
                          mt: 1
                        }} />}</Box>)}
              <Stack direction="row" sx={{
                        flexWrap: "wrap",
                        gap: 1
                      }}><Button variant="contained" color="success" disabled={busy} startIcon={<CheckCircleOutlineRounded />} onClick={() => submitAction(current.key === 'approval' ? 'Pass' : 'Proceed')}>{portalOnly || fieldOnly || loanOnly ? 'Proceed' : taskOnly ? (current.key === 'subsidy' ? 'Redeem subsidy & complete' : 'Complete my task') : current.key === 'approval' ? 'Pass & approve' : current.key === 'subsidy' ? 'Redeem subsidy & close' : 'Proceed to next desk'}</Button>{current.team && <Button disabled={busy} onClick={() => submitAction('In Process')}>Mark in process</Button>}<Button color="warning" disabled={busy} onClick={() => setReasonAction('Hold')}>Hold</Button></Stack>
            </Stack>}
            {file.rate_approval_status === 'Approved' && <Chip label="Admin passed" color="success" size="small" sx={{
                      mt: 2
                    }} />}
            {!file.can_act && !['Completed', 'Cancelled'].includes(file.file_status) && <Alert severity="info" sx={{
                      mt: 2
                    }}>Waiting for {current.role}. You can follow progress in Full tracking.</Alert>}
            {file.can_cancel && <Button color="error" size="small" disabled={busy} onClick={() => setReasonAction('Cancel')} sx={{
                      mt: 2
                    }}>Cancel file</Button>}
          </Box>
          <ProjectSummaryTable>
            <DetailRow label="Customer name" value={file.customer_name} />
            <DetailRow label="Customer phone" value={file.phone_number} />
            <DetailRow label="Reference name" value={file.reference_name} />
            <DetailRow label="Reference phone" value={file.reference_phone} />
            <DetailRow label="AEN office" value={file.aen_office} />
            <DetailRow label="K-number" value={file.k_number} />
            <DetailRow label="Connection category" value={file.connection_category} />
            <DetailRow label="Property type" value={file.property_type} />
            <DetailRow label="Current Sanctioned Load" value={file.current_sanctioned_load != null ? `${file.current_sanctioned_load} kW` : null} />
            <DetailRow label="Load Extension To" value={file.extended_load_kw ? `${file.extended_load_kw} kW` : null} />
            <DetailRow label="Modification type" value={file.modification_type} />
            <DetailRow label="Modification remarks" value={file.modification_remarks} />
            {!taskOnly && <>
              <DetailRow label="Total project cost" value={money(file.total_project_cost)} />
              <DetailRow label="Financing option" value={Number(file.is_loan) ? 'Bank loan' : 'Direct payment'} />
            </>}
            {((!taskOnly && Number(file.is_loan) === 1) || loanOnly) && <>
              <DetailRow label="Loan amount (file)" value={money(file.loan_amount)} />
              <DetailRow label="Loan bank" value={file.loan_bank_name} />
            </>}
            <DetailRow label="In-subsidy capacity" value={file.kw_with_subsidy != null ? `${file.kw_with_subsidy} kW` : null} />
            <DetailRow label="Without-subsidy capacity" value={file.kw_without_subsidy != null ? `${file.kw_without_subsidy} kW` : null} />
            <DetailRow label="Total solar capacity" value={`${Number(file.kw_with_subsidy || 0) + Number(file.kw_without_subsidy || 0)} kW`} />
            <DetailRow label="Panel company" value={file.panel_company} />
            <DetailRow label="Panel wattage" value={file.panel_wattage} />
            <DetailRow label="Inverter company" value={file.inverter_company} />
            <DetailRow label="Inverter capacity" value={file.inverter_capacity_kw != null ? `${file.inverter_capacity_kw} kW` : null} />
            <DetailRow label="Inverter phase" value={file.inverter_phase} />
            <DetailRow label="Front structure height" value={file.structure_height_front != null ? `${file.structure_height_front} ft` : null} />
            <DetailRow label="Back structure height" value={file.structure_height_back != null ? `${file.structure_height_back} ft` : null} />
            <DetailRow label="Other site notes" value={file.other_site_notes} />
            {!taskOnly && <>
              <DetailRow label="Advance booking payment" value={money(data.payments.filter(payment => payment.payment_stage === 'Initial Advance').reduce((sum,payment) => sum + Number(payment.amount),0))} />
              <DetailRow label="Payment entries" value={money(data.recorded_received ?? data.total_paid)} />
              <DetailRow label="Pending verification" value={money(data.pending_verification || 0)} />
              <DetailRow label="Verified received" value={money(data.total_paid)} />
              <DetailRow label="Balance after verified payments" value={money(data.balance_due)} />
            </>}
            <DetailRow label="Installation team" value={file.installation_team} />
            <DetailRow label="Created" value={date(file.created_at)} />
          </ProjectSummaryTable>
        </Box>
      </Stack>}
      {tab === 1 && <Box sx={panel}><Typography variant="h6" sx={{
                  fontWeight: 800,
                  mb: 2
                }}>{accountsOnly ? 'My Accounts checks' : taskOnly ? (loanOnly ? 'My loan tasks' : fieldOnly ? 'My field tasks' : portalOnly ? 'My portal tasks' : 'My installation tasks') : 'From approval to subsidy'}</Typography>{data.steps.map((step, index) => {
                  const active = step.key === current.key;
                  const events = data.events.filter(event => event.step_key === step.key && ['Proceed', 'Pass'].includes(event.action));
                  const done = events.length > 0 || file.file_status === 'Completed';
                  return <Stack key={step.key} direction="row" sx={{
                    gap: 2,
                    py: 2,
                    borderBottom: '1px solid #edf1f5',
                    opacity: active || done ? 1 : .65
                  }}><Box sx={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      bgcolor: done ? '#dcfce7' : active ? '#dbeafe' : '#f1f5f9',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      color: done ? '#15803d' : '#1e40af',
                      fontWeight: 800
                    }}>{done ? 'Done' : index + 1}</Box><Box sx={{
                      flex: 1
                    }}><Typography sx={{
                        fontWeight: 750
                      }}>{step.name}</Typography><Typography variant="body2" sx={{
                        color: "text.secondary"
                      }}>{step.role}</Typography>{events.map(event => <Typography key={event.id} variant="caption" sx={{
                        display: "block"
                      }}>{event.performed_by_name} | {date(event.created_at)}</Typography>)}</Box>{active && <Chip size="small" color="primary" label={file.file_status === 'Completed' ? 'Complete' : 'Current'} />}</Stack>;
                })}<Typography variant="caption" sx={{
                  color: "text.secondary",
                  display: "block",
                  mt: 2
                }}>{ownTracking ? 'Only your task activity is shown.' : 'Older file activity remains available in Activity log.'}</Typography></Box>}
      {tab === 2 && !taskOnly && <Stack spacing={2}><Box sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs:'1fr', sm:'repeat(3,minmax(0,1fr))' },
                  gap: 2
                }}>{[['Project cost', file.total_project_cost], ['Payment entries', data.recorded_received ?? data.total_paid], ['Pending verification', data.pending_verification || 0], ['Verified received', data.total_paid], ['Balance after verified payments', data.balance_due]].map(([label, value]) => <Box key={label} sx={panel}><Typography variant="caption" sx={{
                      color: "text.secondary"
                    }}>{label}</Typography><Typography sx={{
                      fontWeight: 800
                    }}>{money(value)}</Typography></Box>)}</Box>
        {file.can_add_payment && <PaymentForm busy={busy} onSave={form => run(() => addWebPayment(file.id, form))} />}
        {!data.payments.length && <Alert severity="info">No payments recorded yet.</Alert>}
        {data.payments.map(payment => <Box key={payment.id} sx={panel}><Stack direction={{
                    xs: 'column',
                    sm: 'row'
                  }} sx={{
                    justifyContent: "space-between",
                    gap: 1
                  }}><Box><Typography variant="h6" sx={{
                        fontWeight: 800
                      }}>{money(payment.amount)}</Typography><Typography variant="body2">{payment.payment_stage} | {payment.payment_mode} | {payment.reference_number || 'No reference'}</Typography><Typography variant="caption" sx={{
                        color: "text.secondary"
                      }}>Added by {payment.created_by_name || 'Sales'} | {date(payment.created_at)}</Typography>{Number(payment.is_verified) === 1 && <Typography variant="caption" sx={{
                        display: "block",
                        color: "success.main"
                      }}>Verified by {payment.verified_by_name} | {date(payment.verified_at)}</Typography>}</Box><Stack direction="row" sx={{
                      alignItems: "center",
                      gap: 1
                    }}><Chip size="small" color={Number(payment.is_verified) ? 'success' : payment.status === 'Cancelled' ? 'default' : 'warning'} label={Number(payment.is_verified) ? 'Verified' : payment.status} />{file.can_verify && !Number(payment.is_verified) && payment.status === 'Pending' && file.file_status !== 'Cancelled' && <Button disabled={busy} onClick={() => run(() => verifyWebPayment(payment.id))}>Verify</Button>}{file.can_cancel_payment && !Number(payment.is_verified) && payment.status === 'Pending' && file.file_status !== 'Cancelled' && <Button color="error" disabled={busy} onClick={() => { setPaymentCancel(payment); setPaymentCancelReason(''); }}>Cancel</Button>}<IconButton aria-label="Print payment receipt" onClick={() => setReceipt(payment)}><ReceiptLongOutlined /></IconButton></Stack></Stack></Box>)}
        <Typography variant="h6" sx={{
                  fontWeight: 800,
                  pt: 2
                }}>Project expenses</Typography>
        {file.can_verify && !['Cancelled', 'Completed'].includes(file.file_status) && <ExpenseForm busy={busy} onSave={form => run(() => addWebExpense(file.id, form))} />}
        {!data.expenses.length && <Typography sx={{
                  color: "text.secondary"
                }}>No expenses recorded.</Typography>}
        {data.expenses.map(expense => <Stack key={expense.id} direction="row" sx={[{
                  justifyContent: "space-between",
                  alignItems: "center"
                }, panel]}><Box><Typography sx={{
                      fontWeight: 750
                    }}>{expense.expense_category} - {money(expense.amount)}</Typography><Typography variant="body2" sx={{
                      color: "text.secondary"
                    }}>{expense.description}</Typography></Box><Stack direction="row" sx={{
                    gap: 1,
                    alignItems: "center"
                  }}><Chip size="small" color={Number(expense.is_cleared) ? 'success' : 'warning'} label={Number(expense.is_cleared) ? 'Cleared' : 'Unclear'} />{file.can_verify && file.file_status !== 'Cancelled' && <Button disabled={busy} onClick={() => run(() => clearWebExpense(expense.id))}>{Number(expense.is_cleared) ? 'Mark unclear' : 'Clear'}</Button>}</Stack></Stack>)}
      </Stack>}
      {tab === 3 && <Stack spacing={1.5}>{!portalOnly && !['Cancelled', 'Completed'].includes(file.file_status) && <Box sx={panel}><Button component="label" variant="outlined" disabled={busy} startIcon={<UploadFileOutlined />}>Upload document<input hidden type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => upload(event, false)} /></Button><Typography variant="caption" sx={{
                    ml: 2
                  }}>Maximum 10 MB per file</Typography></Box>}{!data.documents.length && <Alert severity="info">No documents uploaded yet.</Alert>}{data.documents.map(doc => <Stack key={doc.id} direction="row" sx={[{
                  alignItems: "center",
                  justifyContent: "space-between"
                }, panel]}><Box><Typography sx={{
                      fontWeight: 700
                    }}>{doc.doc_type}</Typography><Typography variant="caption" sx={{
                      color: "text.secondary"
                    }}>{doc.original_filename} | {doc.uploaded_by_name} | {date(doc.created_at)}</Typography></Box><Button startIcon={<VisibilityOutlined />} onClick={() => setPreview(doc)}>View</Button></Stack>)}</Stack>}
      {tab === 4 && <Box sx={panel}><Typography variant="h6" sx={{
                  fontWeight: 800,
                  mb: 2
                }}>Activity log</Typography>{[...data.timeline].reverse().map(entry => <Box key={entry.id} sx={{
                  py: 2,
                  borderBottom: '1px solid #e2e8f0'
                }}><Stack direction="row" sx={{
                    justifyContent: "space-between",
                    gap: 1
                  }}><Typography sx={{
                      fontWeight: 700
                    }}>{entry.stage_name}</Typography><Chip size="small" label={entry.action_taken} color={entry.action_taken === 'Cancel' ? 'error' : 'default'} /></Stack><Typography variant="body2" sx={{
                    mt: 1
                  }}>{entry.remarks || '-'}</Typography><Typography variant="caption" sx={{
                    color: "text.secondary"
                  }}>{entry.performed_by_name} | {entry.performed_by_role} | {date(entry.created_at)}</Typography>{entry.proof_attachment_url && data.documents.filter(doc => doc.file_url === entry.proof_attachment_url).map(doc => <Button key={doc.id} size="small" startIcon={<VisibilityOutlined />} onClick={() => setPreview(doc)}>View proof</Button>)}</Box>)}{data.events.filter(event => event.step_key === 'installation_details' && event.action === 'Proceed').map(event => {
                  const payload = typeof event.payload === 'string' ? JSON.parse(event.payload) : event.payload;
                  return payload?.panel_serial_numbers ? <Box key={event.id} sx={{
                    py: 2
                  }}><Typography sx={{
                      fontWeight: 750
                    }}>Panel serial numbers / portal reference</Typography><Typography sx={{
                      whiteSpace: 'pre-wrap'
                    }}>{payload.panel_serial_numbers}</Typography></Box> : null;
                })}{data.events.filter(event => event.step_key === 'feedback' && event.action === 'Proceed').map(event => {
                  const payload = typeof event.payload === 'string' ? JSON.parse(event.payload) : event.payload;
                  return <Box key={event.id} sx={{
                    mt: 2
                  }}><Typography sx={{
                      fontWeight: 750
                    }}>Customer feedback</Typography>{[['plant_started', 'Plant started'], ['wifi_connected', 'Wi-Fi connected'], ['customer_explained', 'Customer explanation']].map(([key, label]) => <Typography key={key} variant="body2">{label}: {payload[key]} {payload[key + '_remark'] && `- ${payload[key + '_remark']}`}</Typography>)}</Box>;
                })}</Box>}
      </Box></>}
    </DialogContent><DialogActions sx={{
          px: 3,
          bgcolor: '#fff'
        }}>{busy && <CircularProgress size={20} />}{file?.can_delete && <Button color="error" disabled={busy} onClick={()=>{setDeleteConfirmation('');setDeleteOpen(true);}}>Permanently delete project</Button>}<Button disabled={busy} onClick={onClose}>Close</Button></DialogActions>
  </Dialog>
  <Dialog open={deleteOpen} onClose={()=>!busy && setDeleteOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Permanently delete project</DialogTitle><DialogContent><Alert severity="error" sx={{mb:2}}>This permanently deletes this project, payments, expenses, history and uploaded documents. This cannot be undone. The linked lead remains.</Alert><Typography sx={{mb:2}}>Type {file?.file_number} to confirm.</Typography><TextField autoFocus fullWidth label="Project file number" value={deleteConfirmation} onChange={event=>setDeleteConfirmation(event.target.value)} />{error && <Alert severity="error" sx={{mt:2}}>{error}</Alert>}</DialogContent><DialogActions><Button disabled={busy} onClick={()=>setDeleteOpen(false)}>Back</Button><Button color="error" variant="contained" disabled={busy || !file?.file_number || deleteConfirmation!==file.file_number} onClick={permanentlyDelete}>Permanently delete</Button></DialogActions></Dialog>
  <Dialog open={!!reasonAction} onClose={() => !busy && setReasonAction('')} fullWidth sx={{
        maxWidth: "sm"
      }}><DialogTitle>{reasonAction === 'Cancel' ? 'Cancel file' : 'Put file on hold'}</DialogTitle><DialogContent><Typography variant="body2" sx={{
            color: "text.secondary",
            mb: 2
          }}>{reasonAction === 'Cancel' ? 'This removes the file from operational queues. Its records and cancellation reason remain with Super Admin.' : 'Add a reason so the next person has the full context.'}</Typography><TextField autoFocus fullWidth multiline minRows={3} required label="Reason" value={reason} onChange={event => setReason(event.target.value)} />{error && <Alert severity="error" sx={{
            mt: 2
          }}>{error}</Alert>}</DialogContent><DialogActions><Button disabled={busy} onClick={() => setReasonAction('')}>Back</Button><Button color={reasonAction === 'Cancel' ? 'error' : 'warning'} variant="contained" disabled={busy || !reason.trim()} onClick={() => submitAction(reasonAction, reason)}>Confirm {reasonAction}</Button></DialogActions></Dialog>
  <Dialog open={reportOpen} onClose={() => setReportOpen(false)} fullWidth sx={{
        maxWidth: "md"
      }}><DialogTitle>Work completion report</DialogTitle><DialogContent><Box id="work-completion-report" sx={panel}><h1>Smart Sun Power</h1><h2>Work Completion Report</h2><p>File: {file?.file_number}<br />Customer: {file?.customer_name}<br />Phone: {file?.phone_number}<br />AEN Office: {file?.aen_office}<br />K-number: {file?.k_number}</p><p>Solar capacity: {Number(file?.kw_with_subsidy || 0) + Number(file?.kw_without_subsidy || 0)} kW<br />Panel: {file?.panel_company} / {file?.panel_wattage}<br />Inverter: {file?.inverter_company} / {file?.inverter_phase}<br />Installation team: {file?.installation_team}</p><section><h3>Panel serial numbers / portal reference</h3><p style={{
                whiteSpace: 'pre-wrap'
              }}>{action.panel_serial_numbers || 'Not entered'}</p></section><p>Prepared on: {new Date().toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata'
              })}</p><p>Prepared by: ____________________</p><p>Authorized signature: ____________________</p></Box><Typography variant="caption" sx={{
            color: "text.secondary"
          }}>Use Print / Save as PDF, then upload the PDF to this stage.</Typography></DialogContent><DialogActions><Button onClick={() => setReportOpen(false)}>Close</Button><Button variant="contained" onClick={() => printDocument(document.getElementById('work-completion-report'))}>Print / Save as PDF</Button></DialogActions></Dialog>
  <DocumentPreview document={preview} onClose={() => setPreview(null)} />
  <Dialog open={!!paymentCancel} onClose={() => !busy && setPaymentCancel(null)} fullWidth maxWidth="sm"><DialogTitle>Cancel payment entry</DialogTitle><DialogContent><Typography variant="body2" sx={{ color:'text.secondary', mb:2 }}>This cancels only the selected pending payment entry. The project file will remain active.</Typography><TextField autoFocus fullWidth required multiline minRows={3} label="Cancellation reason" value={paymentCancelReason} onChange={event => setPaymentCancelReason(event.target.value)} /></DialogContent><DialogActions><Button disabled={busy} onClick={() => setPaymentCancel(null)}>Back</Button><Button color="error" variant="contained" disabled={busy || !paymentCancelReason.trim()} onClick={async () => { const ok = await run(() => cancelWebPayment(paymentCancel.id, paymentCancelReason)); if (ok) { setPaymentCancel(null); setPaymentCancelReason(''); } }}>Cancel payment</Button></DialogActions></Dialog>
  <ReceiptPrintModal open={!!receipt} onClose={() => setReceipt(null)} paymentData={receipt} fileData={file ? {
        ...file,
        total_paid: data.total_paid
      } : null} />
  </></ThemeProvider>;
}
