import { ThemeProvider } from "@mui/material/styles";
import { operationsTheme } from "./BackOffice/operationsTheme";
import { useState, useEffect } from "react";
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Typography, Box, Stack, Alert, CircularProgress, IconButton, Grid, MenuItem, FormControlLabel, Switch, RadioGroup, Radio, Chip } from "@mui/material";
import { Close as CloseIcon, EmojiEventsRounded as TrophyIcon, CloudUploadRounded as UploadIcon, PersonOutlineRounded as PersonIcon, BoltRounded as BoltIcon, AccountBalanceRounded as BankIcon, SolarPowerRounded as SolarIcon, DescriptionRounded as DocIcon, ReceiptLongRounded as ReceiptIcon, CheckCircleRounded as CheckCircleIcon } from "@mui/icons-material";
import { createProjectFileFromLead } from "../services/projectFileIntake";
import { uploadWebDocument } from "../services/webWorkflowService";
import ReceiptPrintModal from "./BackOffice/ReceiptPrintModal";
const COLORS = {
  primary: "#005BAC",
  primaryDark: "#0B3A63",
  primarySoft: "#E0F2FE",
  accent: "#38BDF8",
  bg: "#F8FAFC",
  card: "#FFFFFF",
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  textPrimary: "#0F172A",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  success: "#16A34A",
  successSoft: "#DCFCE7",
  warning: "#D97706",
  warningSoft: "#FEF3C7",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2"
};
const dialogControlSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "8px",
    backgroundColor: "#F8FAFC",
    fontSize: "0.82rem",
    color: COLORS.textPrimary,
    fontFamily: "inherit",
    "& fieldset": {
      borderColor: COLORS.border
    },
    "&:hover fieldset": {
      borderColor: COLORS.borderStrong
    },
    "&.Mui-focused": {
      backgroundColor: "#FFFFFF"
    },
    "&.Mui-focused fieldset": {
      borderColor: COLORS.primary,
      borderWidth: "1.5px"
    },
    "& .MuiOutlinedInput-input": {
      color: COLORS.textPrimary,
      WebkitTextFillColor: COLORS.textPrimary,
      py: 1.1,
      px: 1.4
    }
  }
};
const FieldLabel = ({
  children,
  required
}) => <Typography sx={{
  fontSize: "0.7rem",
  fontWeight: 700,
  color: COLORS.textSecondary,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  mb: 0.5,
  fontFamily: "inherit"
}}>
    {children} {required && <Box component="span" sx={{
    color: COLORS.danger
  }}>*</Box>}
  </Typography>;
const SectionHeader = ({
  title,
  icon
}) => <Box sx={{
  display: "flex",
  alignItems: "center",
  gap: 0.8,
  pb: 0.8,
  mb: 1.5,
  borderBottom: `1px solid ${COLORS.border}`
}}>
    {icon}
    <Typography sx={{
    fontSize: "0.74rem",
    fontWeight: 800,
    color: COLORS.primaryDark,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    fontFamily: "inherit"
  }}>
      {title}
    </Typography>
  </Box>;
export default function WonStageModal({
  open,
  onClose,
  lead,
  onSuccess
}) {
  // Section 1: Customer Info
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [refName, setRefName] = useState("");
  const [refPhone, setRefPhone] = useState("");
  const [aenOffice, setAenOffice] = useState("");
  const [kNumber, setKNumber] = useState("");

  // Section 2: Connection Type
  const [connCategory, setConnCategory] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [sanctionedLoad, setSanctionedLoad] = useState("");
  const [modRequired, setModRequired] = useState(false);
  const [modType, setModType] = useState("");
  const [extendedLoadKw, setExtendedLoadKw] = useState("");
  const [modificationRemarks, setModificationRemarks] = useState("");

  // Section 3: Project & Loan
  const [isLoan, setIsLoan] = useState(false);
  const [loanAmount, setLoanAmount] = useState("");
  const [loanBankName, setLoanBankName] = useState("");
  const [totalCost, setTotalCost] = useState("");

  // Section 4: Solar Specs
  const [kwWithSub, setKwWithSub] = useState("");
  const [kwWithoutSub, setKwWithoutSub] = useState("");
  const [panelCompany, setPanelCompany] = useState("");
  const [otherPanel, setOtherPanel] = useState("");
  const [otherInverter, setOtherInverter] = useState("");
  const [pendingFileId, setPendingFileId] = useState(null);
  const [localPreview, setLocalPreview] = useState(null);
  const [panelWattage, setPanelWattage] = useState("");
  const [inverterCompany, setInverterCompany] = useState("");
  const [inverterKw, setInverterKw] = useState("");
  const [inverterPhase, setInverterPhase] = useState("");
  const [heightFront, setHeightFront] = useState("");
  const [heightBack, setHeightBack] = useState("");
  const [notes, setNotes] = useState("");

  // Section 5: Dynamic Documents
  const [aadhaarFile, setAadhaarFile] = useState(null);
  const [billFile, setBillFile] = useState(null);
  const [chequeFile, setChequeFile] = useState(null);
  const [panFile, setPanFile] = useState(null);
  const [propFile, setPropFile] = useState(null);
  const [terraceFiles, setTerraceFiles] = useState([null, null, null, null]);
  const [meterFile, setMeterFile] = useState(null);

  // Section 6: Advance Payment
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("");
  const [refNumber, setRefNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Receipt Modal State
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [createdReceiptData, setCreatedReceiptData] = useState(null);
  const [createdFileData, setCreatedFileData] = useState(null);

  // Initialize the project intake when a different lead is opened.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (open && lead) {
      setCustomerName("");
      setCustomerPhone("");
      setAenOffice("");
      setKNumber("");
      setRefName("");
      setRefPhone("");
      setConnCategory("");
      setPropertyType("");
      setSanctionedLoad("");
      setModRequired(false);
      setModType("");
      setExtendedLoadKw("");
      setModificationRemarks("");
      setIsLoan(false);
      setLoanAmount("");
      setLoanBankName("");
      const cap = "";
      setKwWithSub(cap);
      setInverterKw(cap);
      setTotalCost("");
      setAdvanceAmount("");
      setPaymentMode("");
      setPanelCompany("");
      setInverterCompany("");
      setPanelWattage("");
      setInverterPhase("");
      setHeightFront("");
      setHeightBack("");
      setKwWithoutSub("");
      setNotes("");
      setRefNumber("");
      setBankName("");
      setOtherPanel("");
      setOtherInverter("");
      setAadhaarFile(null);
      setBillFile(null);
      setChequeFile(null);
      setPanFile(null);
      setPropFile(null);
      setTerraceFiles([null, null, null, null]);
      setMeterFile(null);
      setErrorMsg("");
      setPendingFileId(null);
      setSubmitting(false);
    }
  }, [open, lead]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleSubmit = async () => {
    if (!lead?.id) return;
    if (!sanctionedLoad || Number(sanctionedLoad) <= 0 || !inverterKw || Number(inverterKw) <= 0 || !inverterPhase || !paymentMode || !panelCompany || !inverterCompany || !panelWattage.trim() || panelCompany === 'Other' && !otherPanel.trim() || inverterCompany === 'Other' && !otherInverter.trim()) {
      setErrorMsg('Enter sanctioned load, inverter capacity, panel watt, brands, phase and payment mode.');
      return;
    }
    const sitePhotos = [...terraceFiles, meterFile];
    if ([aadhaarFile, billFile, chequeFile, panFile, propFile, ...sitePhotos].some(file => file && file.size > 10 * 1024 * 1024)) {
      setErrorMsg('Maximum upload size is 10 MB per document.');
      return;
    }
    // Validations
    if (!customerName.trim()) {
      setErrorMsg("Customer Name is required.");
      return;
    }
    if (!customerPhone.trim()) {
      setErrorMsg("Customer Phone Number is required.");
      return;
    }
    if (!aenOffice.trim()) {
      setErrorMsg("AEN Office is mandatory.");
      return;
    }
    if (!kNumber.trim()) {
      setErrorMsg("K-Number (Electricity Account No.) is mandatory.");
      return;
    }
    if (isLoan && (!loanAmount || Number(loanAmount) <= 0)) {
      setErrorMsg("Loan Amount (₹) is required for Bank Loan files.");
      return;
    }
    if (isLoan && !loanBankName.trim()) {
      setErrorMsg("Bank Name is required for Bank Loan files.");
      return;
    }
    if (modRequired && modType === "Load Extension" && (!extendedLoadKw || Number(extendedLoadKw) <= 0)) {
      setErrorMsg("Extended Load (kW) is required for Load Extension.");
      return;
    }
    if (!totalCost || Number(totalCost) <= 0) {
      setErrorMsg("Total Project Cost (₹) is required.");
      return;
    }
    if (!kwWithSub || Number(kwWithSub) <= 0) {
      setErrorMsg("Solar Capacity (kW) is required.");
      return;
    }
    if (!advanceAmount || Number(advanceAmount) <= 0) {
      setErrorMsg("Advance Booking Amount (₹) is required.");
      return;
    }
    if (!aadhaarFile || !billFile || !chequeFile) {
      setErrorMsg("Mandatory Documents: Aadhaar, Electricity Bill, and Cancelled Cheque are required.");
      return;
    }
    if (isLoan && !panFile) {
      setErrorMsg("PAN Card is mandatory for Loan files.");
      return;
    }
    if (modRequired && !propFile) {
      setErrorMsg("Property Document is mandatory when Connection Modification is selected.");
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg("");
      const totalCapacity = Number(kwWithSub) + Number(kwWithoutSub || 0);
      const autoPhase = Number(extendedLoadKw || sanctionedLoad) >= 5.0 || totalCapacity >= 5.0 ? "3 Phase" : "1 Phase";

      const statusPayload = {
        status: 'Won', deal_amount: Number(totalCost), required_kw: totalCapacity,
        system_capacity_kw: totalCapacity, payment_status: 'Advance',
        remark: `Converted to Won. Project File initiated. ${notes || ''}`
      };

      // 2. Create Project File in Back-Office
      const filePayload = {
        lead_id: lead.id,
        customer_name: customerName.trim(),
        phone_number: customerPhone.trim(),
        reference_name: refName.trim() || null,
        reference_phone: refPhone.trim() || null,
        aen_office: aenOffice.trim(),
        k_number: kNumber.trim(),
        connection_category: connCategory,
        property_type: propertyType,
        current_sanctioned_load: Number(sanctionedLoad),
        modification_required: modRequired,
        modification_type: modRequired ? modType : "None",
        extended_load_kw: modRequired && extendedLoadKw ? Number(extendedLoadKw) : null,
        modification_remarks: modRequired ? modificationRemarks : null,
        phase_type: autoPhase,
        is_loan: isLoan,
        loan_amount: isLoan && loanAmount ? Number(loanAmount) : null,
        loan_bank_name: isLoan ? loanBankName.trim() : null,
        total_project_cost: Number(totalCost),
        kw_with_subsidy: Number(kwWithSub),
        kw_without_subsidy: Number(kwWithoutSub || 0),
        panel_company: panelCompany === "Other" ? otherPanel.trim() : panelCompany,
        panel_wattage: panelWattage,
        inverter_company: inverterCompany === "Other" ? otherInverter.trim() : inverterCompany,
        inverter_kw: Number(inverterKw),
        inverter_phase: inverterPhase,
        structure_height_front: Number(heightFront),
        structure_height_back: Number(heightBack),
        other_site_notes: notes,
        advance_amount: Number(advanceAmount),
        payment_mode: paymentMode,
        reference_number: refNumber,
        bank_name: bankName
      };
      const fileRes = await createProjectFileFromLead({ lead, filePayload, statusPayload, pendingFile: pendingFileId });
      setPendingFileId({
        id: fileRes.file_id,
        number: fileRes.file_number
      });
      const fileId = fileRes.file_id;

      // 3. Upload attached documents
      const docsToUpload = [{
        file: aadhaarFile,
        type: "Aadhaar Card"
      }, {
        file: billFile,
        type: "Electricity Bill"
      }, {
        file: chequeFile,
        type: "Cancelled Cheque"
      }, {
        file: panFile,
        type: "PAN Card"
      }, {
        file: propFile,
        type: "Property Document"
      }, ...terraceFiles.map((file, index) => ({
        file,
        type: `Terrace Photo ${index + 1}`
      })), {
        file: meterFile,
        type: "Meter Photo"
      }].filter(d => Boolean(d.file));
      for (const item of docsToUpload) {
        await uploadWebDocument(fileId, item.file, null, item.type);
      }
      setCreatedReceiptData({
        amount: advanceAmount,
        payment_mode: paymentMode,
        reference_number: refNumber,
        receipt_number: `REC-${fileRes.file_number}`
      });
      setCreatedFileData({
        customer_name: customerName.trim(),
        phone_number: customerPhone.trim(),
        file_number: fileRes.file_number,
        aen_office: aenOffice.trim(),
        k_number: kNumber.trim(),
        total_project_cost: totalCost,
        kw_with_subsidy: kwWithSub,
        kw_without_subsidy: kwWithoutSub
      });
      setReceiptOpen(true);
      if (onSuccess) {
        onSuccess(lead.status === "Won" ? { project_file_created:true, file_id:fileId } : {
          required_kw: totalCapacity,
          deal_amount: Number(totalCost),
          payment_status: "Advance",
          remark: `Converted to Won. Project File initiated. ${notes || ""}`
        });
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.response?.data?.message || err.message || "Failed to create project file");
    } finally {
      setSubmitting(false);
    }
  };
  if (!lead) return null;
  return <ThemeProvider theme={operationsTheme}><>
      {localPreview && <SelectedDocumentPreview file={localPreview} onClose={() => setLocalPreview(null)} />}
      <Dialog open={Boolean(open && lead)} onClose={submitting ? undefined : onClose} fullWidth slotProps={{
        paper: {
          sx: {
            borderRadius: "14px",
            border: `1px solid ${COLORS.border}`,
            boxShadow: "0 20px 40px rgba(15,23,42,0.12)",
            overflow: "hidden"
          }
        }
      }} sx={{
        maxWidth: "md"
      }}>
        {/* Header */}
        <DialogTitle sx={{
          px: 3,
          py: 2,
          borderBottom: `1px solid ${COLORS.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: "#FFFFFF"
        }}>
          <Box sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5
          }}>
            <Box sx={{
              width: 40,
              height: 40,
              borderRadius: "10px",
              backgroundColor: COLORS.primarySoft,
              color: COLORS.primary,
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}>
              <TrophyIcon sx={{
                fontSize: 24
              }} />
            </Box>
            <Box>
              <Typography sx={{
                fontWeight: 800,
                fontSize: "1.05rem",
                color: COLORS.primaryDark,
                lineHeight: 1.2
              }}>
                {lead.status === "Won" ? "Create Project File" : "Mark Lead as Won & File Onboarding"}
              </Typography>
              <Typography sx={{
                fontSize: "0.74rem",
                color: COLORS.textSecondary,
                mt: 0.3
              }}>
                Client: <b>{lead?.customer_name}</b> • Mobile: <b>{lead?.mobile_number}</b>
              </Typography>
            </Box>
          </Box>
          <IconButton size="small" onClick={onClose} disabled={submitting} sx={{
            border: `1px solid ${COLORS.border}`,
            borderRadius: "8px",
            p: 0.8,
            "&:hover": {
              backgroundColor: "#F1F5F9"
            }
          }}>
            <CloseIcon sx={{
              fontSize: "small"
            }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{
          p: 3,
          backgroundColor: "#FFFFFF",
          maxHeight: "75vh"
        }}>
          {errorMsg && <Alert severity="error" sx={{
            mb: 2.5,
            borderRadius: "8px",
            fontSize: "0.8rem",
            fontWeight: 600
          }}>
              {errorMsg}
            </Alert>}

          <Stack spacing={3}>
            {/* SECTION 1: CUSTOMER & REFERENCE DETAILS */}
            <Box>
              <SectionHeader title="1. Customer & Reference Details" icon={<PersonIcon sx={{
                fontSize: 16,
                color: COLORS.primary
              }} />} />
              <Grid container spacing={1.8}>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Customer Name (As per Bill)</FieldLabel>
                  <TextField fullWidth size="small" placeholder="e.g. Ramesh Kumar" value={customerName} onChange={e => setCustomerName(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Customer Phone Number</FieldLabel>
                  <TextField fullWidth size="small" placeholder="e.g. 9876543210" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel>Reference Name (Lead Generator / Source)</FieldLabel>
                  <TextField fullWidth size="small" placeholder="Optional - who referred / lead source" value={refName} onChange={e => setRefName(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel>Reference Phone Number</FieldLabel>
                  <TextField fullWidth size="small" placeholder="Optional - reference phone" value={refPhone} onChange={e => setRefPhone(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>AEN Office (Manual / Free Text)</FieldLabel>
                  <TextField fullWidth size="small" placeholder="e.g. Mansarovar, Jaipur / Sanganer / Kota / Alwar" value={aenOffice} onChange={e => setAenOffice(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>K-Number (Electricity A/C)</FieldLabel>
                  <TextField fullWidth size="small" placeholder="e.g. 210123456789" value={kNumber} onChange={e => setKNumber(e.target.value)} sx={dialogControlSx} />
                </Grid>
              </Grid>
            </Box>

            {/* SECTION 2: CONNECTION TYPE & MODIFICATION */}
            <Box>
              <SectionHeader title="2. Connection Type & Modification" icon={<BoltIcon sx={{
                fontSize: 16,
                color: COLORS.primary
              }} />} />
              <Grid container spacing={2} sx={{
                alignItems: "center"
              }}>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <FieldLabel>Connection Category</FieldLabel>
                  <RadioGroup row value={connCategory} onChange={e => setConnCategory(e.target.value)}>
                    <FormControlLabel value="DS" control={<Radio size="small" sx={{
                      color: COLORS.borderStrong,
                      "&.Mui-checked": {
                        color: COLORS.primary
                      }
                    }} />} label={<Typography sx={{
                      fontSize: "0.82rem",
                      fontWeight: 600
                    }}>DS (Domestic)</Typography>} />
                    <FormControlLabel value="NDS" control={<Radio size="small" sx={{
                      color: COLORS.borderStrong,
                      "&.Mui-checked": {
                        color: COLORS.primary
                      }
                    }} />} label={<Typography sx={{
                      fontSize: "0.82rem",
                      fontWeight: 600
                    }}>NDS</Typography>} />
                  </RadioGroup>
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <FieldLabel>Property Type</FieldLabel>
                  <RadioGroup row value={propertyType} onChange={e => setPropertyType(e.target.value)}>
                    <FormControlLabel value="House" control={<Radio size="small" sx={{
                      color: COLORS.borderStrong,
                      "&.Mui-checked": {
                        color: COLORS.primary
                      }
                    }} />} label={<Typography sx={{
                      fontSize: "0.82rem",
                      fontWeight: 600
                    }}>House</Typography>} />
                    <FormControlLabel value="Flat" control={<Radio size="small" sx={{
                      color: COLORS.borderStrong,
                      "&.Mui-checked": {
                        color: COLORS.primary
                      }
                    }} />} label={<Typography sx={{
                      fontSize: "0.82rem",
                      fontWeight: 600
                    }}>Flat</Typography>} />
                  </RadioGroup>
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <FieldLabel required>Current Sanctioned Load (kW)</FieldLabel>
                  <TextField fullWidth size="small" type="number" value={sanctionedLoad} onChange={e => setSanctionedLoad(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={12}>
                  <Box sx={{
                    p: 1.8,
                    borderRadius: "10px",
                    backgroundColor: "#F8FAFC",
                    border: `1px solid ${COLORS.border}`
                  }}>
                    <FormControlLabel control={<Switch checked={modRequired} onChange={e => setModRequired(e.target.checked)} sx={{
                      "& .MuiSwitch-switchBase.Mui-checked": {
                        color: COLORS.warning
                      },
                      "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                        backgroundColor: COLORS.warning
                      }
                    }} />} label={<Typography sx={{
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      color: COLORS.primaryDark
                    }}>
                          Connection Modification Required? (Load Extension / Name Transfer)
                        </Typography>} />
                    {modRequired && <Grid container spacing={1.8} sx={{
                      mt: 1
                    }}>
                        <Grid size={{
                        xs: 12,
                        sm: 4
                      }}>
                          <FieldLabel required>Modification Type</FieldLabel>
                          <TextField select fullWidth size="small" value={modType} onChange={e => setModType(e.target.value)} sx={dialogControlSx}>
                            <MenuItem value="" disabled>Select modification type</MenuItem>
                            <MenuItem value="Load Extension" sx={{
                            fontSize: "0.8rem"
                          }}>Load Extension</MenuItem>
                            <MenuItem value="Name Transfer" sx={{
                            fontSize: "0.8rem"
                          }}>Name Transfer</MenuItem>
                            <MenuItem value="New Connection" sx={{
                            fontSize: "0.8rem"
                          }}>New Connection</MenuItem>
                            <MenuItem value="Category Change" sx={{
                            fontSize: "0.8rem"
                          }}>Category Change</MenuItem>
                          </TextField>
                        </Grid>
                        <Grid size={{
                        xs: 12,
                        sm: 4
                      }}>
                          <FieldLabel required={modType === "Load Extension"}>To Load (kW)</FieldLabel>
                          <TextField fullWidth size="small" type="number" placeholder="e.g. 10.0" value={extendedLoadKw} onChange={e => setExtendedLoadKw(e.target.value)} sx={dialogControlSx} />
                        </Grid>
                        <Grid size={{
                        xs: 12,
                        sm: 4
                      }}>
                          <FieldLabel>Modification Remarks (Optional)</FieldLabel>
                          <TextField fullWidth size="small" placeholder="e.g. 2 kW to 10 kW extension note" value={modificationRemarks} onChange={e => setModificationRemarks(e.target.value)} sx={dialogControlSx} />
                        </Grid>
                      </Grid>}
                  </Box>
                </Grid>
              </Grid>
            </Box>

            {/* SECTION 3: PROJECT FINANCIALS & BANK LOAN */}
            <Box>
              <SectionHeader title="3. Project Financials & Bank Loan" icon={<BankIcon sx={{
                fontSize: 16,
                color: COLORS.primary
              }} />} />
              <Grid container spacing={1.8}>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Total Project Cost (₹)</FieldLabel>
                  <TextField fullWidth size="small" type="number" placeholder="e.g. 250000" value={totalCost} onChange={e => setTotalCost(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel>Financing Option</FieldLabel>
                  <Box sx={{
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: "8px",
                    px: 1.5,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    backgroundColor: "#F8FAFC"
                  }}>
                    <FormControlLabel control={<Switch checked={isLoan} onChange={e => setIsLoan(e.target.checked)} sx={{
                      "& .MuiSwitch-switchBase.Mui-checked": {
                        color: COLORS.primary
                      },
                      "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                        backgroundColor: COLORS.primary
                      }
                    }} />} label={<Typography sx={{
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      color: COLORS.primaryDark
                    }}>
                          Bank Loan File? (Financed)
                        </Typography>} />
                  </Box>
                </Grid>
                {isLoan && <>
                    <Grid size={{
                    xs: 12,
                    sm: 6
                  }}>
                      <FieldLabel required>Loan Amount (₹)</FieldLabel>
                      <TextField fullWidth size="small" type="number" placeholder="e.g. 200000" value={loanAmount} onChange={e => setLoanAmount(e.target.value)} sx={dialogControlSx} />
                    </Grid>
                    <Grid size={{
                    xs: 12,
                    sm: 6
                  }}>
                      <FieldLabel required>Bank Name</FieldLabel>
                      <TextField fullWidth size="small" placeholder="e.g. SBI, HDFC, Canara Bank" value={loanBankName} onChange={e => setLoanBankName(e.target.value)} sx={dialogControlSx} />
                    </Grid>
                  </>}
              </Grid>
            </Box>

            {/* SECTION 4: SOLAR TECHNICAL SPECS */}
            <Box>
              <Box sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                pb: 0.8,
                mb: 1.5,
                borderBottom: `1px solid ${COLORS.border}`
              }}>
                <Box sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.8
                }}>
                  <SolarIcon sx={{
                    fontSize: 16,
                    color: COLORS.primary
                  }} />
                  <Typography sx={{
                    fontSize: "0.74rem",
                    fontWeight: 800,
                    color: COLORS.primaryDark,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em"
                  }}>
                    4. Solar Technical Specs
                  </Typography>
                </Box>
                <Chip size="small" label={`Total Plant: ${(Number(kwWithSub || 0) + Number(kwWithoutSub || 0)).toFixed(1)} kW`} sx={{
                  height: 22,
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  backgroundColor: COLORS.primarySoft,
                  color: COLORS.primary
                }} />
              </Box>
              <Grid container spacing={1.8}>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>In-Subsidy Capacity (kW)</FieldLabel>
                  <TextField fullWidth size="small" type="number" placeholder="e.g. 3" value={kwWithSub} onChange={e => setKwWithSub(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel>Without Subsidy Capacity (kW)</FieldLabel>
                  <TextField fullWidth size="small" type="number" placeholder="0" value={kwWithoutSub} onChange={e => setKwWithoutSub(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Panel Company</FieldLabel>
                  <TextField select fullWidth size="small" slotProps={{
                    select: {
                      displayEmpty: true
                    }
                  }} value={panelCompany} onChange={e => setPanelCompany(e.target.value)} sx={dialogControlSx}><MenuItem value="" disabled>Select panel brand</MenuItem><MenuItem value="Waaree">Waaree</MenuItem><MenuItem value="Adani">Adani</MenuItem><MenuItem value="Other">Other</MenuItem></TextField>{panelCompany === "Other" && <TextField fullWidth size="small" label="Panel brand name" value={otherPanel} onChange={e => setOtherPanel(e.target.value)} sx={{
                    mt: 1
                  }} />}
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Panel Watt</FieldLabel>
                  <TextField fullWidth size="small" placeholder="Enter panel watt" value={panelWattage} onChange={e => setPanelWattage(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <FieldLabel required>Inverter Company</FieldLabel>
                  <TextField select fullWidth size="small" slotProps={{
                    select: {
                      displayEmpty: true
                    }
                  }} value={inverterCompany} onChange={e => setInverterCompany(e.target.value)} sx={dialogControlSx}><MenuItem value="" disabled>Select inverter brand</MenuItem><MenuItem value="Polycab">Polycab</MenuItem><MenuItem value="Luminous">Luminous</MenuItem><MenuItem value="K-Solar">K-Solar</MenuItem><MenuItem value="Havells">Havells</MenuItem><MenuItem value="Other">Other</MenuItem></TextField>{inverterCompany === "Other" && <TextField fullWidth size="small" label="Inverter brand name" value={otherInverter} onChange={e => setOtherInverter(e.target.value)} sx={{
                    mt: 1
                  }} />}
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <FieldLabel>Inverter Capacity (kW)</FieldLabel>
                  <TextField fullWidth size="small" type="number" value={inverterKw} onChange={e => setInverterKw(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <FieldLabel>Inverter Phase</FieldLabel>
                  <TextField select fullWidth size="small" slotProps={{
                    select: {
                      displayEmpty: true
                    }
                  }} value={inverterPhase} onChange={e => setInverterPhase(e.target.value)} sx={dialogControlSx}>
                    <MenuItem value="" disabled>Select Phase</MenuItem>
                    <MenuItem value="1 Phase" sx={{
                      fontSize: "0.8rem"
                    }}>1 Phase</MenuItem>
                    <MenuItem value="3 Phase" sx={{
                      fontSize: "0.8rem"
                    }}>3 Phase</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel>Front Structure Height (ft)</FieldLabel>
                  <TextField fullWidth size="small" type="number" placeholder="7" value={heightFront} onChange={e => setHeightFront(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel>Back Structure Height (ft)</FieldLabel>
                  <TextField fullWidth size="small" type="number" placeholder="9" value={heightBack} onChange={e => setHeightBack(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={12}>
                  <FieldLabel>Other Site Notes (Optional)</FieldLabel>
                  <TextField fullWidth multiline rows={2} size="small" placeholder="e.g. High shadow in morning, elevated structure requested" value={notes} onChange={e => setNotes(e.target.value)} sx={dialogControlSx} />
                </Grid>
              </Grid>
            </Box>

            {/* SECTION 5: MANDATORY DOCUMENTS UPLOAD */}
            <Box>
              <SectionHeader title="5. Mandatory Documents Upload" icon={<DocIcon sx={{
                fontSize: 16,
                color: COLORS.primary
              }} />} />
              <Grid container spacing={1.5}>
                <Grid size={12}>
                  <Typography variant="caption" sx={{ display:'block', mb: 1, color: COLORS.textSecondary, fontWeight: 700 }}>
                    Optional site photos: up to 4 terrace photos and 1 meter photo.
                  </Typography>
                </Grid>
                {terraceFiles.map((file, index) => <Grid key={`terrace-${index}`} size={{ xs: 12, sm: 6 }}>
                  <Button variant="outlined" component="label" fullWidth startIcon={file ? <CheckCircleIcon sx={{ color: COLORS.success, fontSize: 16 }} /> : <UploadIcon sx={{ fontSize: 16 }} />} sx={{ height: 40, borderRadius: "8px", textTransform: "none", fontSize: "0.78rem", fontWeight: 700, borderColor: file ? COLORS.success : COLORS.borderStrong, backgroundColor: file ? COLORS.successSoft : "#F8FAFC", color: file ? COLORS.success : COLORS.textPrimary }}>
                    <Box component="span" sx={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{file ? file.name : `Terrace Photo ${index + 1} (optional)`}</Box>
                    <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={event => setTerraceFiles(previous => previous.map((item, itemIndex) => itemIndex === index ? event.target.files[0] || null : item))} />
                  </Button>
                  {file && <Button size="small" onClick={() => setLocalPreview(file)}>View terrace photo {index + 1}</Button>}
                </Grid>)}
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Button variant="outlined" component="label" fullWidth startIcon={meterFile ? <CheckCircleIcon sx={{ color: COLORS.success, fontSize: 16 }} /> : <UploadIcon sx={{ fontSize: 16 }} />} sx={{ height: 40, borderRadius: "8px", textTransform: "none", fontSize: "0.78rem", fontWeight: 700, borderColor: meterFile ? COLORS.success : COLORS.borderStrong, backgroundColor: meterFile ? COLORS.successSoft : "#F8FAFC", color: meterFile ? COLORS.success : COLORS.textPrimary }}>
                    <Box component="span" sx={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{meterFile ? meterFile.name : "Meter Photo (optional)"}</Box>
                    <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={event => setMeterFile(event.target.files[0] || null)} />
                  </Button>
                  {meterFile && <Button size="small" onClick={() => setLocalPreview(meterFile)}>View meter photo</Button>}
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <Button variant="outlined" component="label" fullWidth startIcon={aadhaarFile ? <CheckCircleIcon sx={{
                    color: COLORS.success,
                    fontSize: 16
                  }} /> : <UploadIcon sx={{
                    fontSize: 16
                  }} />} sx={{
                    height: 40,
                    borderRadius: "8px",
                    textTransform: "none",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    borderColor: aadhaarFile ? COLORS.success : COLORS.borderStrong,
                    backgroundColor: aadhaarFile ? COLORS.successSoft : "#F8FAFC",
                    color: aadhaarFile ? COLORS.success : COLORS.textPrimary,
                    "&:hover": {
                      backgroundColor: aadhaarFile ? COLORS.successSoft : "#F1F5F9"
                    }
                  }}>
                    <Box component="span" sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}>
                      {aadhaarFile ? aadhaarFile.name : "Aadhaar Card *"}
                    </Box>
                    <input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setAadhaarFile(e.target.files[0])} />
                  </Button>
                    {aadhaarFile && <Button size="small" onClick={() => setLocalPreview(aadhaarFile)}>View Aadhaar</Button>}
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <Button variant="outlined" component="label" fullWidth startIcon={billFile ? <CheckCircleIcon sx={{
                    color: COLORS.success,
                    fontSize: 16
                  }} /> : <UploadIcon sx={{
                    fontSize: 16
                  }} />} sx={{
                    height: 40,
                    borderRadius: "8px",
                    textTransform: "none",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    borderColor: billFile ? COLORS.success : COLORS.borderStrong,
                    backgroundColor: billFile ? COLORS.successSoft : "#F8FAFC",
                    color: billFile ? COLORS.success : COLORS.textPrimary,
                    "&:hover": {
                      backgroundColor: billFile ? COLORS.successSoft : "#F1F5F9"
                    }
                  }}>
                    <Box component="span" sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}>
                      {billFile ? billFile.name : "Electricity Bill *"}
                    </Box>
                    <input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setBillFile(e.target.files[0])} />
                  </Button>
                    {billFile && <Button size="small" onClick={() => setLocalPreview(billFile)}>View electricity bill</Button>}
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 4
                }}>
                  <Button variant="outlined" component="label" fullWidth startIcon={chequeFile ? <CheckCircleIcon sx={{
                    color: COLORS.success,
                    fontSize: 16
                  }} /> : <UploadIcon sx={{
                    fontSize: 16
                  }} />} sx={{
                    height: 40,
                    borderRadius: "8px",
                    textTransform: "none",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    borderColor: chequeFile ? COLORS.success : COLORS.borderStrong,
                    backgroundColor: chequeFile ? COLORS.successSoft : "#F8FAFC",
                    color: chequeFile ? COLORS.success : COLORS.textPrimary,
                    "&:hover": {
                      backgroundColor: chequeFile ? COLORS.successSoft : "#F1F5F9"
                    }
                  }}>
                    <Box component="span" sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}>
                      {chequeFile ? chequeFile.name : "Cancelled Cheque *"}
                    </Box>
                    <input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setChequeFile(e.target.files[0])} />
                  </Button>
                    {chequeFile && <Button size="small" onClick={() => setLocalPreview(chequeFile)}>View cancelled cheque</Button>}
                </Grid>
                {isLoan && <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                    <Button variant="outlined" component="label" fullWidth startIcon={panFile ? <CheckCircleIcon sx={{
                    color: COLORS.success,
                    fontSize: 16
                  }} /> : <UploadIcon sx={{
                    fontSize: 16
                  }} />} sx={{
                    height: 40,
                    borderRadius: "8px",
                    textTransform: "none",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    borderColor: panFile ? COLORS.success : COLORS.warning,
                    backgroundColor: panFile ? COLORS.successSoft : COLORS.warningSoft,
                    color: panFile ? COLORS.success : COLORS.warning,
                    "&:hover": {
                      backgroundColor: panFile ? COLORS.successSoft : "#FEF3C7"
                    }
                  }}>
                      <Box component="span" sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}>
                        {panFile ? panFile.name : "PAN Card * (Loan Mandatory)"}
                      </Box>
                      <input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setPanFile(e.target.files[0])} />
                    </Button>
                    {panFile && <Button size="small" onClick={() => setLocalPreview(panFile)}>View PAN</Button>}
                  </Grid>}
                {modRequired && <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                    <Button variant="outlined" component="label" fullWidth startIcon={propFile ? <CheckCircleIcon sx={{
                    color: COLORS.success,
                    fontSize: 16
                  }} /> : <UploadIcon sx={{
                    fontSize: 16
                  }} />} sx={{
                    height: 40,
                    borderRadius: "8px",
                    textTransform: "none",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    borderColor: propFile ? COLORS.success : COLORS.warning,
                    backgroundColor: propFile ? COLORS.successSoft : COLORS.warningSoft,
                    color: propFile ? COLORS.success : COLORS.warning,
                    "&:hover": {
                      backgroundColor: propFile ? COLORS.successSoft : "#FEF3C7"
                    }
                  }}>
                      <Box component="span" sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}>
                        {propFile ? propFile.name : "Property Doc * (Load Extension)"}
                      </Box>
                      <input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setPropFile(e.target.files[0])} />
                    </Button>
                    {propFile && <Button size="small" onClick={() => setLocalPreview(propFile)}>View property document</Button>}
                  </Grid>}
              </Grid>
            </Box>

            {/* SECTION 6: ADVANCE BOOKING PAYMENT */}
            <Box>
              <SectionHeader title="6. Advance Booking Payment" icon={<ReceiptIcon sx={{
                fontSize: 16,
                color: COLORS.primary
              }} />} />
              <Grid container spacing={1.8}>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Advance Booking Amount (₹)</FieldLabel>
                  <TextField fullWidth size="small" type="number" placeholder="e.g. 10000" value={advanceAmount} onChange={e => setAdvanceAmount(e.target.value)} sx={dialogControlSx} />
                </Grid>
                <Grid size={{
                  xs: 12,
                  sm: 6
                }}>
                  <FieldLabel required>Payment Mode</FieldLabel>
                  <TextField select fullWidth size="small" slotProps={{
                    select: {
                      displayEmpty: true
                    }
                  }} value={paymentMode} onChange={e => setPaymentMode(e.target.value)} sx={dialogControlSx}>
                    <MenuItem value="" disabled>Select Mode</MenuItem>
                    <MenuItem value="Cash" sx={{
                      fontSize: "0.8rem"
                    }}>Cash</MenuItem>
                    <MenuItem value="QR" sx={{
                      fontSize: "0.8rem"
                    }}>QR / UPI</MenuItem>
                    <MenuItem value="Online" sx={{
                      fontSize: "0.8rem"
                    }}>Online / NEFT</MenuItem>
                    <MenuItem value="Cheque" sx={{
                      fontSize: "0.8rem"
                    }}>Cheque</MenuItem>
                  </TextField>
                </Grid>
                {paymentMode !== "Cash" && <>
                    <Grid size={{
                    xs: 12,
                    sm: 6
                  }}>
                      <FieldLabel>Transaction / Cheque / UTR No.</FieldLabel>
                      <TextField fullWidth size="small" placeholder="e.g. UTR123456789" value={refNumber} onChange={e => setRefNumber(e.target.value)} sx={dialogControlSx} />
                    </Grid>
                    <Grid size={{
                    xs: 12,
                    sm: 6
                  }}>
                      <FieldLabel>Bank Name</FieldLabel>
                      <TextField fullWidth size="small" placeholder="e.g. State Bank of India" value={bankName} onChange={e => setBankName(e.target.value)} sx={dialogControlSx} />
                    </Grid>
                  </>}
              </Grid>
            </Box>
          </Stack>
        </DialogContent>

        {/* Footer Actions */}
        <DialogActions sx={{
          px: 3,
          py: 2,
          borderTop: `1px solid ${COLORS.border}`,
          backgroundColor: "#FAFBFD",
          display: "flex",
          justifyContent: "flex-end",
          gap: 1.2
        }}>
          <Button onClick={onClose} disabled={submitting} sx={{
            height: 36,
            px: 2.2,
            borderRadius: "8px",
            textTransform: "none",
            fontWeight: 700,
            fontSize: "0.8rem",
            color: COLORS.textSecondary,
            border: `1px solid ${COLORS.border}`,
            backgroundColor: "#FFFFFF",
            "&:hover": {
              backgroundColor: "#F1F5F9"
            }
          }}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} variant="contained" disabled={submitting} startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <TrophyIcon sx={{
            fontSize: 16
          }} />} sx={{
            height: 36,
            px: 2.5,
            borderRadius: "8px",
            textTransform: "none",
            fontWeight: 700,
            fontSize: "0.8rem",
            backgroundColor: COLORS.primary,
            color: "#FFFFFF",
            boxShadow: "none",
            "&:hover": {
              backgroundColor: COLORS.primaryDark,
              boxShadow: "0 2px 8px rgba(0,91,172,0.25)"
            }
          }}>
            {submitting ? "Submitting File..." : lead.status === "Won" ? "Create Project File" : "Convert to Won & Initiate File"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 1-Tap Instant Printable Customer Receipt Modal */}
      <ReceiptPrintModal open={receiptOpen} onClose={() => {
        setReceiptOpen(false);
        onClose();
      }} paymentData={createdReceiptData} fileData={createdFileData} />
    </></ThemeProvider>;
}
function SelectedDocumentPreview({
  file,
  onClose
}) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <Dialog open onClose={onClose} fullWidth sx={{
    maxWidth: "md"
  }}><DialogTitle>{file.name}</DialogTitle><DialogContent>{file.type.startsWith('image/') ? <Box component="img" src={url} alt={file.name} sx={{
        width: '100%',
        maxHeight: '70vh',
        objectFit: 'contain'
      }} /> : <Box component="iframe" title="Selected document preview" src={url} sx={{
        width: '100%',
        height: '70vh',
        border: 0
      }} />}</DialogContent><DialogActions><Button onClick={onClose}>Close</Button></DialogActions></Dialog>;
}
