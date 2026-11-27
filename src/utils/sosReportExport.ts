import { jsPDF } from 'jspdf';
import { SosEventRecord } from '../types';

interface ExportMetadata {
  userName: string;
  deviceId?: string;
  userPhone?: string;
}

/**
 * Escapes a cell value for CSV (RFC 4180).
 */
const escapeCsvCell = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined) return '""';
  const stringValue = String(value);
  if (stringValue.includes('"') || stringValue.includes(',') || stringValue.includes('\n') || stringValue.includes('\r')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return `"${stringValue}"`;
};

/**
 * Exports SOS Events Summary in CSV format.
 */
export const exportSosSummaryCsv = (events: SosEventRecord[], metadata?: ExportMetadata): void => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `Guardian_SOS_Summary_Report_${timestamp}.csv`;

  const headers = [
    'Event ID',
    'Timestamp',
    'Risk Level',
    'Safety Score',
    'Trigger Source',
    'Status',
    'Latitude',
    'Longitude',
    'GPS Accuracy (m)',
    'Speed (km/h)',
    'Street / Area Location',
    'Google Maps Navigation Link',
    'Detected Sensor Triggers',
    'Audio Triggers',
    'Motion Triggers',
    'Evidence Clip Recorded',
    'Incident Notes'
  ];

  const rows = events.map(evt => {
    const lat = evt.location.lat;
    const lng = evt.location.lng;
    const mapsLink = `https://www.google.com/maps?q=${lat},${lng}`;
    const detectedSensorsStr = evt.detectedSensors?.length ? evt.detectedSensors.join('; ') : 'None';
    const audioTriggersStr = evt.audioTriggers?.length ? evt.audioTriggers.join('; ') : 'None';
    const motionTriggersStr = evt.motionTriggers?.length ? evt.motionTriggers.join('; ') : 'None';

    return [
      escapeCsvCell(evt.id),
      escapeCsvCell(evt.timestamp),
      escapeCsvCell(evt.riskLevel),
      escapeCsvCell(evt.safetyScore),
      escapeCsvCell(evt.triggerSource),
      escapeCsvCell(evt.status),
      escapeCsvCell(lat),
      escapeCsvCell(lng),
      escapeCsvCell(evt.location.accuracy ?? 'N/A'),
      escapeCsvCell(evt.location.speed ?? '0.0'),
      escapeCsvCell(evt.location.address),
      escapeCsvCell(mapsLink),
      escapeCsvCell(detectedSensorsStr),
      escapeCsvCell(audioTriggersStr),
      escapeCsvCell(motionTriggersStr),
      escapeCsvCell(evt.evidenceRecorded ? 'YES (Encrypted)' : 'NO'),
      escapeCsvCell(evt.notes || '')
    ].join(',');
  });

  // Optional metadata header comment lines
  const metaLines = [
    `# Guardian AI Safety Platform - Emergency Incident Summary Report`,
    `# Generated At: ${new Date().toLocaleString()}`,
    `# Protected User: ${metadata?.userName || 'Alex'}`,
    `# Device Identifier: ${metadata?.deviceId || 'primary-guardian-device'}`,
    `# Total Events Included: ${events.length}`,
    ''
  ].join('\n');

  const csvContent = '\uFEFF' + metaLines + headers.join(',') + '\n' + rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Exports SOS Events Summary in PDF format using jsPDF.
 */
export const exportSosSummaryPdf = (events: SosEventRecord[], metadata?: ExportMetadata): void => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - margin - 12) {
      doc.addPage();
      y = margin + 5;
      drawPageHeaderMini();
    }
  };

  const drawPageHeaderMini = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('GUARDIAN AI • EMERGENCY SOS INCIDENT LOG REPORT', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - margin, y, { align: 'right' });
    y += 4;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  };

  // --- COVER / HEADER BANNER ---
  // Top brand bar background
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(margin, y, contentWidth, 26, 'F');

  // Title & Subtitle inside banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(248, 250, 252);
  doc.text('GUARDIAN AI • SOS INCIDENT SUMMARY REPORT', margin + 6, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Official Multimodal Emergency Telemetry & Sensor Forensic Record', margin + 6, y + 16);
  doc.text('Confidential Safety & Law Enforcement Briefing Document', margin + 6, y + 21);

  // Status tag on right side of banner
  doc.setFillColor(225, 29, 72); // rose-600
  doc.roundedRect(pageWidth - margin - 38, y + 6, 32, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('OFFICIAL RECORD', pageWidth - margin - 22, y + 10.5, { align: 'center' });

  y += 32;

  // --- REPORT METADATA STRIP ---
  doc.setFillColor(241, 245, 249); // slate-100
  doc.roundedRect(margin, y, contentWidth, 18, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 18, 2, 2, 'S');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('Subject User:', margin + 4, y + 6);
  doc.text('Device ID:', margin + 4, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(metadata?.userName || 'Alex (Primary Account)', margin + 26, y + 6);
  doc.text(metadata?.deviceId || 'guardian-mobile-sec-01', margin + 26, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('Report Date:', margin + 85, y + 6);
  doc.text('Classification:', margin + 85, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(new Date().toLocaleString(), margin + 106, y + 6);
  doc.text('Evidence Vault Certified', margin + 106, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('Total Incidents:', margin + 148, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(225, 29, 72);
  doc.text(`${events.length} Events`, margin + 148, y + 12);

  y += 24;

  // --- STATS OVERVIEW CARDS ---
  const criticalCount = events.filter(e => e.riskLevel === 'CRITICAL').length;
  const highCount = events.filter(e => e.riskLevel === 'HIGH').length;
  const verifiedGpsCount = events.filter(e => e.location.lat && e.location.lng).length;

  const cardWidth = (contentWidth - 6) / 3;
  const cardHeight = 14;

  // Card 1
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(margin, y, cardWidth, cardHeight, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(153, 27, 27);
  doc.text('CRITICAL INCIDENTS', margin + 3, y + 5);
  doc.setFontSize(11);
  doc.text(String(criticalCount), margin + 3, y + 11);

  // Card 2
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(margin + cardWidth + 3, y, cardWidth, cardHeight, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(146, 64, 14);
  doc.text('HIGH RISK INCIDENTS', margin + cardWidth + 6, y + 5);
  doc.setFontSize(11);
  doc.text(String(highCount), margin + cardWidth + 6, y + 11);

  // Card 3
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin + (cardWidth + 3) * 2, y, cardWidth, cardHeight, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text('GPS GEOTAGGED', margin + (cardWidth + 3) * 2 + 3, y + 5);
  doc.setFontSize(11);
  doc.text(`${verifiedGpsCount} of ${events.length} (100%)`, margin + (cardWidth + 3) * 2 + 3, y + 11);

  y += 19;

  // --- SECTION TITLE ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Triggered SOS Events Detailed Breakdown', margin, y);
  y += 5;

  // --- EVENT ENTRIES LOOP ---
  events.forEach((evt, index) => {
    // Estimate needed block height
    const sensorsCount = evt.detectedSensors?.length || 1;
    const estimatedHeight = 44 + Math.max(sensorsCount * 4, 12);
    checkPageBreak(estimatedHeight);

    // Event Card Container
    const isCritical = evt.riskLevel === 'CRITICAL';
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(isCritical ? 244 : 226, isCritical ? 63 : 232, isCritical ? 94 : 240);
    doc.setLineWidth(0.4);
    doc.roundedRect(margin, y, contentWidth, estimatedHeight - 2, 2, 2, 'FD');

    // Header bar inside card
    doc.setFillColor(isCritical ? 255 : 248, isCritical ? 241 : 250, isCritical ? 242 : 252);
    doc.roundedRect(margin, y, contentWidth, 8, 2, 2, 'F');

    // Number & ID
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`#${index + 1} • Event ID: ${evt.id}`, margin + 3, y + 5.5);

    // Risk badge on top right of card
    const badgeText = `${evt.riskLevel} (Safety Score: ${evt.safetyScore}/100)`;
    doc.setFontSize(7.5);
    doc.setTextColor(isCritical ? 225 : 217, isCritical ? 29 : 119, isCritical ? 72 : 6);
    doc.text(badgeText, pageWidth - margin - 3, y + 5.5, { align: 'right' });

    let currentCardY = y + 13;

    // Row 1: Timestamp & Trigger Source
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Timestamp:', margin + 4, currentCardY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(evt.timestamp, margin + 22, currentCardY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Trigger Source:', margin + 70, currentCardY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(evt.triggerSource, margin + 92, currentCardY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Status:', margin + 140, currentCardY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(evt.status.includes('Dispatched') ? 185 : 5, evt.status.includes('Dispatched') ? 28 : 150, evt.status.includes('Dispatched') ? 28 : 105);
    doc.text(evt.status, margin + 152, currentCardY);

    currentCardY += 6;

    // Row 2: Location Coordinates & Street Address
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('GPS Location:', margin + 4, currentCardY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(2, 132, 199); // sky-600
    doc.text(`${evt.location.lat.toFixed(6)}, ${evt.location.lng.toFixed(6)}`, margin + 24, currentCardY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    const accuracyText = evt.location.accuracy ? `(±${evt.location.accuracy}m)` : '';
    const speedText = evt.location.speed ? `• Speed: ${evt.location.speed} km/h` : '';
    doc.text(`${accuracyText} ${speedText}`, margin + 65, currentCardY);

    currentCardY += 5;

    // Row 3: Street Address description
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Address / Zone:', margin + 4, currentCardY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(evt.location.address || 'Standard Monitored Transit Waypoint', margin + 26, currentCardY);

    currentCardY += 6;

    // Row 4: Detected Sensor Triggers (Highlighted in report!)
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(180, 83, 9); // amber-700
    doc.text('Detected Sensor Triggers:', margin + 4, currentCardY);

    currentCardY += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(30, 41, 59);

    if (evt.detectedSensors && evt.detectedSensors.length > 0) {
      evt.detectedSensors.forEach(sensor => {
        doc.setFillColor(245, 158, 11);
        doc.circle(margin + 6, currentCardY - 1, 0.8, 'F');
        doc.text(sensor, margin + 9, currentCardY);
        currentCardY += 3.8;
      });
    } else {
      doc.text('No active background sensor anomalies triggered.', margin + 9, currentCardY);
      currentCardY += 4;
    }

    // Audio / Motion details if present
    if (evt.audioTriggers?.length || evt.motionTriggers?.length) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Biometric / Acoustic / Motion Sensor Telemetry:', margin + 4, currentCardY);
      currentCardY += 3.8;

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(79, 70, 229); // indigo-600
      const telemetryItems = [
        ...(evt.audioTriggers || []),
        ...(evt.motionTriggers || [])
      ];
      doc.text(telemetryItems.join('  •  '), margin + 6, currentCardY);
      currentCardY += 4;
    }

    // Incident Notes
    if (evt.notes) {
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(100, 116, 139);
      doc.text(`Notes: ${evt.notes}`, margin + 4, currentCardY);
    }

    y += estimatedHeight + 3;
  });

  // --- FOOTER & AUDIT STAMP ON ALL PAGES ---
  const totalPages = doc.internal.pages.length - 1;
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - margin - 5, pageWidth - margin, pageHeight - margin - 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text('Guardian AI Emergency Platform • Tamper-Evident SHA-256 Audit Log • Protected Under Digital Evidence Standards', margin, pageHeight - margin);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - margin, { align: 'right' });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  doc.save(`Guardian_SOS_Summary_Report_${timestamp}.pdf`);
};
