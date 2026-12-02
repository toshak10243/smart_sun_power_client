import React from "react";
import {
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Stack,
  Divider,
  Paper,
  Grid,
  Chip,
  IconButton,
} from "@mui/material";
import {
  PrintRounded as PrintIcon,
  CloseRounded as CloseIcon,
  SolarPowerRounded as SolarIcon,
  CheckCircleRounded as CheckIcon,
  DescriptionRounded as DocIcon,
} from "@mui/icons-material";

export default function FileSummaryPrintModal({ open, onClose, fileData, payments = [] }) {
  if (!fileData) return null;

  const handlePrint = () => {
    window.print();
  };

  const todayStr = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const totalKw = (Number(fileData.kw_with_subsidy || 0) + Number(fileData.kw_without_subsidy || 0)) || (Number(fileData.solar_capacity || 0)) || 0;
  const isModification = !!fileData.is_in_modification || (fileData.modification_type && fileData.modification_type !== "None");

  const totalPaid = payments
    .filter((p) => p.status === "Approved" || p.is_verified)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalCost = Number(fileData.total_project_cost || 0);
  const balanceDue = Math.max(0, totalCost - totalPaid);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            p: 1,
            backgroundColor: "#FFFFFF",
          },
        },
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", px: 2, pt: 1.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: "#0B3A63", display: "flex", alignItems: "center", gap: 1 }}>
          <DocIcon sx={{ color: "#00B5EF" }} /> Lead Summary & Technical Specifications PDF
        </Typography>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: { xs: 2, sm: 3 } }} id="printable-lead-summary">
        <Box
          sx={{
            p: 3,
            border: "1.5px solid #CBD5E1",
            borderRadius: 2.5,
            bgcolor: "#FFFFFF",
            fontFamily: "'Inter', sans-serif",
            color: "#0F172A",
            "@media print": {
              border: "none",
              p: 0,
            },
          }}
        >
          {/* Header Banner */}
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ pb: 2, borderBottom: "2px solid #00B5EF" }}>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 900, color: "#0B3A63", letterSpacing: "-0.5px", display: "flex", alignItems: "center", gap: 1 }}>
                <SolarIcon sx={{ color: "#00B5EF", fontSize: 28 }} /> SMART SUN POWER
              </Typography>
              <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 600, display: "block" }}>
                Solar Installation, Rooftop Energy Solutions & Discom Operations
              </Typography>
              <Typography variant="caption" sx={{ color: "#94A3B8" }}>
                Web: smartsunpower.tech • Project Operations Hub
              </Typography>
            </Box>
            <Box sx={{ textAlign: "right" }}>
              <Chip
                label={`FILE: ${fileData.file_number}`}
                sx={{
                  fontWeight: 800,
                  fontSize: "0.85rem",
                  backgroundColor: "#EFF6FF",
                  color: "#1D4ED8",
                  border: "1px solid #BFDBFE",
                  mb: 0.5,
                }}
              />
              <Typography variant="caption" sx={{ color: "#64748B", display: "block", fontWeight: 600 }}>
                Date Generated: {todayStr}
              </Typography>
              <Typography variant="caption" sx={{ color: "#64748B", display: "block" }}>
                Status: <b>{fileData.file_status || "Active"}</b> (Stage {fileData.current_stage}: {fileData.stage_name || fileData.current_stage_name})
              </Typography>
            </Box>
          </Stack>

          {/* Section 1: Customer & Lead Details */}
          <Box sx={{ mt: 2.5, mb: 2 }}>
            <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color: "#0B3A63", textTransform: "uppercase", letterSpacing: "0.5px", mb: 1 }}>
              1. Customer & Reference Details
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(4, 1fr)" }, gap: 1.5, p: 1.5, bgcolor: "#F8FAFC", borderRadius: 2, border: "1px solid #E2E8F0" }}>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>CUSTOMER NAME</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: "#0F172A" }}>{fileData.customer_name || "—"}</Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>PHONE NUMBER</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>{fileData.phone_number || "—"}</Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>REFERENCE / LEAD SOURCE</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>{fileData.reference_name || "Direct Customer"}</Typography>
                {fileData.reference_phone && <Typography sx={{ fontSize: "0.72rem", color: "#64748B" }}>{fileData.reference_phone}</Typography>}
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>AEN OFFICE & K-NO</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: "#0B3A63" }}>{fileData.aen_office || "—"}</Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#334155", fontWeight: 600 }}>K-No: {fileData.k_number || "—"}</Typography>
              </Box>
            </Box>
          </Box>

          {/* Section 2: Connection Type & Modification Details */}
          <Box sx={{ mb: 2 }}>
            <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color: "#0B3A63", textTransform: "uppercase", letterSpacing: "0.5px", mb: 1 }}>
              2. Connection & Modification Specifications
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(4, 1fr)" }, gap: 1.5, p: 1.5, bgcolor: "#F8FAFC", borderRadius: 2, border: "1px solid #E2E8F0" }}>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>CATEGORY & PROPERTY</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>
                  {fileData.connection_category || "DS"} ({fileData.connection_category === "DS" ? "Domestic" : "Non-Domestic"}) • {fileData.property_type || "House"}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>SANCTIONED LOAD</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>{fileData.current_sanctioned_load || 1} kW</Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>MODIFICATION REQUIRED?</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: isModification ? "#D97706" : "#059669" }}>
                  {isModification ? (fileData.modification_type || "Load Extension") : "No (Direct Solar)"}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>TARGET EXTENDED LOAD</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: isModification ? "#D97706" : "#0F172A" }}>
                  {fileData.extended_load_kw ? `${fileData.extended_load_kw} kW` : (isModification ? "Required" : "N/A")}
                </Typography>
                {fileData.modification_remarks && (
                  <Typography sx={{ fontSize: "0.72rem", color: "#64748B" }}>Note: {fileData.modification_remarks}</Typography>
                )}
              </Box>
            </Box>
          </Box>

          {/* Section 3: Solar Technical Specifications */}
          <Box sx={{ mb: 2 }}>
            <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color: "#0B3A63", textTransform: "uppercase", letterSpacing: "0.5px", mb: 1 }}>
              3. Solar Technical Specifications
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, gap: 1.5, p: 1.5, bgcolor: "#F8FAFC", borderRadius: 2, border: "1px solid #E2E8F0" }}>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>SOLAR CAPACITY & BREAKUP</Typography>
                <Typography sx={{ fontSize: "0.92rem", fontWeight: 900, color: "#0B3A63" }}>{totalKw} kW Total</Typography>
                <Typography sx={{ fontSize: "0.72rem", color: "#64748B" }}>
                  Subsidy: {fileData.kw_with_subsidy || 0} kW • Non-Subsidy: {fileData.kw_without_subsidy || 0} kW
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>SOLAR PANEL SPECS</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: "#0F172A" }}>{fileData.panel_company || "Standard Brand"}</Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#475569" }}>Wattage: {fileData.panel_wattage || "540W"}</Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>INVERTER SPECIFICATIONS</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: "#0F172A" }}>{fileData.inverter_company || "Standard Brand"}</Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#475569" }}>
                  {fileData.inverter_capacity_kw || fileData.inverter_kw || totalKw} kW • {fileData.inverter_phase || fileData.phase_type || "1 Phase"}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>STRUCTURE HEIGHT</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>
                  Front: {fileData.structure_height_front || 0} ft • Back: {fileData.structure_height_back || 0} ft
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>GRID CONNECTION PHASE</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>{fileData.phase_type || "1 Phase"}</Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>INSTALLATION TEAM</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0F172A" }}>{fileData.installation_team || "Standard Team"}</Typography>
              </Box>
              {fileData.other_site_notes && (
                <Box sx={{ gridColumn: "1 / -1" }}>
                  <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>SITE & INSTALLATION NOTES</Typography>
                  <Typography sx={{ fontSize: "0.8rem", color: "#334155" }}>{fileData.other_site_notes}</Typography>
                </Box>
              )}
            </Box>
          </Box>

          {/* Section 4: Financials, Loan & Payment Ledger */}
          <Box sx={{ mb: 1 }}>
            <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color: "#0B3A63", textTransform: "uppercase", letterSpacing: "0.5px", mb: 1 }}>
              4. Commercial, Loan & Payment Status
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(4, 1fr)" }, gap: 1.5, p: 1.5, bgcolor: "#F8FAFC", borderRadius: 2, border: "1px solid #E2E8F0" }}>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>TOTAL PROJECT COST</Typography>
                <Typography sx={{ fontSize: "1rem", fontWeight: 900, color: "#0B3A63" }}>
                  ₹ {totalCost.toLocaleString("en-IN")}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>FINANCE / LOAN MODE</Typography>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 800, color: fileData.is_loan ? "#7C3AED" : "#059669" }}>
                  {fileData.is_loan ? `Bank Loan (${fileData.loan_bank_name || "Bank"})` : "Self Funded (Cash/Cheque)"}
                </Typography>
                {fileData.is_loan && fileData.loan_amount && (
                  <Typography sx={{ fontSize: "0.75rem", color: "#7C3AED", fontWeight: 700 }}>
                    Loan Amount: ₹ {Number(fileData.loan_amount).toLocaleString("en-IN")}
                  </Typography>
                )}
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>TOTAL VERIFIED PAID</Typography>
                <Typography sx={{ fontSize: "1rem", fontWeight: 900, color: "#059669" }}>
                  ₹ {totalPaid.toLocaleString("en-IN")}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.68rem", color: "#64748B", fontWeight: 700 }}>OUTSTANDING BALANCE</Typography>
                <Typography sx={{ fontSize: "1rem", fontWeight: 900, color: balanceDue > 0 ? "#DC2626" : "#059669" }}>
                  ₹ {balanceDue.toLocaleString("en-IN")}
                </Typography>
              </Box>
            </Box>

            {/* Payment Transactions Table */}
            {payments && payments.length > 0 && (
              <Box sx={{ mt: 1.5, p: 1, bgcolor: "#FFFFFF", borderRadius: 2, border: "1px solid #E2E8F0" }}>
                <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569", mb: 0.8 }}>
                  Recorded Payment Installments ({payments.length}):
                </Typography>
                <Stack spacing={0.6}>
                  {payments.map((p, idx) => (
                    <Box key={p.id || idx} sx={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", py: 0.4, borderBottom: "1px dashed #E2E8F0" }}>
                      <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: "#1E293B" }}>
                        {p.payment_stage || `Stage Payment`} ({p.payment_mode || "Cash"})
                      </Typography>
                      <Typography sx={{ fontSize: "0.75rem", fontWeight: 800, color: p.is_verified || p.status === "Approved" ? "#059669" : "#D97706" }}>
                        ₹ {Number(p.amount || 0).toLocaleString("en-IN")} • {p.is_verified || p.status === "Approved" ? "Verified" : "Pending"}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}
          </Box>

          {/* Footer Signatures */}
          <Box sx={{ mt: 3, pt: 2, borderTop: "1px solid #CBD5E1", display: "flex", justifyContent: "space-between" }}>
            <Box sx={{ textAlign: "center", minWidth: 160 }}>
              <Box sx={{ height: 40 }} />
              <Divider sx={{ mb: 0.5 }} />
              <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748B" }}>Authorized Signatory</Typography>
              <Typography sx={{ fontSize: "0.65rem", color: "#94A3B8" }}>Smart Sun Power</Typography>
            </Box>
            <Box sx={{ textAlign: "center", minWidth: 160 }}>
              <Box sx={{ height: 40 }} />
              <Divider sx={{ mb: 0.5 }} />
              <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748B" }}>Customer Acceptance</Typography>
              <Typography sx={{ fontSize: "0.65rem", color: "#94A3B8" }}>{fileData.customer_name}</Typography>
            </Box>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2, borderTop: "1px solid #E2E8F0" }}>
        <Button onClick={onClose} variant="outlined" sx={{ textTransform: "none", fontWeight: 700 }}>
          Close
        </Button>
        <Button
          onClick={handlePrint}
          variant="contained"
          startIcon={<PrintIcon />}
          sx={{
            textTransform: "none",
            fontWeight: 800,
            backgroundColor: "#0B3A63",
            "&:hover": { backgroundColor: "#072642" },
          }}
        >
          Print / Save as PDF
        </Button>
      </DialogActions>
    </Dialog>
  );
}

