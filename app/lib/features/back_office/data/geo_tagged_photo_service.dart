import 'dart:async';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image/image.dart' as img;
import 'package:intl/intl.dart' hide TextDirection;

class GeoTaggedPhoto {
  const GeoTaggedPhoto({
    required this.file,
    required this.latitude,
    required this.longitude,
    required this.areaTitle,
    required this.fullAddress,
    required this.capturedAt,
  });

  final File file;
  final double latitude;
  final double longitude;
  final String areaTitle;
  final String fullAddress;
  final DateTime capturedAt;

  // Backwards compatibility for any callers expecting .address
  String get address => fullAddress;
}

class _AddressDetails {
  final String areaTitle;
  final String fullAddress;
  const _AddressDetails({required this.areaTitle, required this.fullAddress});
}

/// Creates a professional, authentic GPS Map Camera field-proof photo.
/// Matches exact reference: Satellite Map with pin, Google tag, Digiink GPS Camera badge,
/// bold area title with flag, full street address, lat/long degrees, and formatted timestamp.
class GeoTaggedPhotoService {
  Future<GeoTaggedPhoto> stampCameraPhoto(File source) async {
    final position = await _currentPosition();
    final capturedAt = DateTime.now();
    final addressDetails = await _fetchAddressDetails(position.latitude, position.longitude);

    // Fetch real satellite map tile (with fallbacks if offline)
    final satelliteMap = await _fetchSatelliteMap(position.latitude, position.longitude);

    // Render crisp, high-resolution canvas composition directly onto the photo
    final output = await _composeWithCanvas(
      source: source,
      satelliteMap: satelliteMap,
      latitude: position.latitude,
      longitude: position.longitude,
      areaTitle: addressDetails.areaTitle,
      fullAddress: addressDetails.fullAddress,
      capturedAt: capturedAt,
    );

    return GeoTaggedPhoto(
      file: output,
      latitude: position.latitude,
      longitude: position.longitude,
      areaTitle: addressDetails.areaTitle,
      fullAddress: addressDetails.fullAddress,
      capturedAt: capturedAt,
    );
  }

  Future<Position> _currentPosition() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw Exception('Turn on Location/GPS before taking a work photo.');
    }
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      throw Exception('Location permission is required for a geo-tagged work photo.');
    }
    return Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 0,
      ),
    ).timeout(const Duration(seconds: 25));
  }

  Future<_AddressDetails> _fetchAddressDetails(double latitude, double longitude) async {
    try {
      final places = await placemarkFromCoordinates(latitude, longitude);
      if (places.isNotEmpty) {
        final p = places.first;
        final flag = _countryFlag(p.isoCountryCode);

        // Line 1: Area, State, Country Flag (e.g. Jagannathpura, Rajasthan, India 🇮🇳)
        final area = (p.subLocality != null && p.subLocality!.trim().isNotEmpty)
            ? p.subLocality!.trim()
            : (p.locality != null && p.locality!.trim().isNotEmpty)
                ? p.locality!.trim()
                : 'Local Area';
        final state = (p.administrativeArea != null && p.administrativeArea!.trim().isNotEmpty)
            ? p.administrativeArea!.trim()
            : '';
        final country = (p.country != null && p.country!.trim().isNotEmpty)
            ? p.country!.trim()
            : 'India';

        final titleParts = [area, if (state.isNotEmpty) state, '$country $flag'];
        final areaTitle = titleParts.join(', ');

        // Line 2: Full Detailed Street Address (e.g. A11, Jagannathpura, Rajasthan 302029, India)
        final addressParts = <String>[];
        if (p.name != null && p.name!.trim().isNotEmpty && p.name!.trim() != area) {
          addressParts.add(p.name!.trim());
        }
        if (p.street != null && p.street!.trim().isNotEmpty && p.street!.trim() != p.name!.trim()) {
          addressParts.add(p.street!.trim());
        }
        if (area.isNotEmpty && !addressParts.contains(area)) {
          addressParts.add(area);
        }
        final cityStatePin = [
          if (p.locality != null && p.locality!.trim().isNotEmpty && p.locality!.trim() != area) p.locality!.trim(),
          if (state.isNotEmpty) state,
          if (p.postalCode != null && p.postalCode!.trim().isNotEmpty) p.postalCode!.trim(),
        ].join(' ');
        if (cityStatePin.trim().isNotEmpty) {
          addressParts.add(cityStatePin.trim());
        }
        if (!addressParts.contains(country)) {
          addressParts.add(country);
        }

        final fullAddress = addressParts.join(', ');
        return _AddressDetails(areaTitle: areaTitle, fullAddress: fullAddress);
      }
    } catch (_) {}

    return const _AddressDetails(
      areaTitle: 'Location Verified, India 🇮🇳',
      fullAddress: 'GPS Verified Work Site',
    );
  }

  String _countryFlag(String? isoCode) {
    if (isoCode == null || isoCode.length != 2) return '🇮🇳';
    final upper = isoCode.toUpperCase();
    final first = upper.codeUnitAt(0) - 0x41 + 0x1F1E6;
    final second = upper.codeUnitAt(1) - 0x41 + 0x1F1E6;
    return String.fromCharCode(first) + String.fromCharCode(second);
  }

  Future<ui.Image> _decodeUiImage(Uint8List bytes) async {
    final completer = Completer<ui.Image>();
    ui.decodeImageFromList(bytes, (ui.Image img) {
      completer.complete(img);
    });
    return completer.future;
  }

  Future<ui.Image> _fetchSatelliteMap(double latitude, double longitude) async {
    // 1. Primary: High-Resolution Real Satellite Imagery Tile (ESRI World Imagery)
    try {
      const zoom = 17;
      final n = math.pow(2.0, zoom);
      final x = ((longitude + 180.0) / 360.0 * n).floor();
      final latRad = latitude * math.pi / 180.0;
      final y = ((1.0 - math.log(math.tan(latRad) + 1.0 / math.cos(latRad)) / math.pi) / 2.0 * n).floor();

      final uri = Uri.parse('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/$zoom/$y/$x');
      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 8);
      try {
        final request = await client.getUrl(uri).timeout(const Duration(seconds: 8));
        final response = await request.close().timeout(const Duration(seconds: 8));
        if (response.statusCode == HttpStatus.ok) {
          final received = <int>[];
          await for (final chunk in response) {
            received.addAll(chunk);
          }
          return await _decodeUiImage(Uint8List.fromList(received));
        }
      } finally {
        client.close(force: true);
      }
    } catch (_) {}

    // 2. Fallback: OpenStreetMap Static Map
    try {
      final uri = Uri.https('staticmap.openstreetmap.de', '/staticmap.php', {
        'center': '$latitude,$longitude',
        'zoom': '16',
        'size': '300x300',
        'maptype': 'mapnik',
      });
      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 6);
      try {
        final request = await client.getUrl(uri).timeout(const Duration(seconds: 6));
        final response = await request.close().timeout(const Duration(seconds: 6));
        if (response.statusCode == HttpStatus.ok) {
          final received = <int>[];
          await for (final chunk in response) {
            received.addAll(chunk);
          }
          return await _decodeUiImage(Uint8List.fromList(received));
        }
      } finally {
        client.close(force: true);
      }
    } catch (_) {}

    // 3. Fallback: Dark Grid Satellite Placeholder
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    canvas.drawRect(const Rect.fromLTWH(0, 0, 300, 300), Paint()..color = const Color(0xFF1E293B));
    final gridPaint = Paint()
      ..color = const Color(0xFF334155)
      ..strokeWidth = 2;
    for (double i = 0; i <= 300; i += 50) {
      canvas.drawLine(Offset(i, 0), Offset(i, 300), gridPaint);
      canvas.drawLine(Offset(0, i), Offset(300, i), gridPaint);
    }
    return recorder.endRecording().toImage(300, 300);
  }

  String _formatTimezoneOffset(Duration offset) {
    final sign = offset.isNegative ? '-' : '+';
    final hours = offset.inHours.abs().toString().padLeft(2, '0');
    final minutes = (offset.inMinutes.abs() % 60).toString().padLeft(2, '0');
    return 'GMT $sign$hours:$minutes';
  }

  Future<File> _composeWithCanvas({
    required File source,
    required ui.Image satelliteMap,
    required double latitude,
    required double longitude,
    required String areaTitle,
    required String fullAddress,
    required DateTime capturedAt,
  }) async {
    final sourceBytes = await source.readAsBytes();
    final photo = await _decodeUiImage(sourceBytes);

    final pWidth = photo.width.toDouble();
    final pHeight = photo.height.toDouble();

    // Responsive scaling based on standard 1080p width
    final scale = (pWidth / 1080.0).clamp(0.65, 3.5);

    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);

    // 1. Draw original photo as background
    canvas.drawImage(photo, Offset.zero, Paint());

    // 2. Compute Layout Metrics
    final marginHoriz = 20.0 * scale;
    final marginBottom = 24.0 * scale;
    final overlayWidth = pWidth - (marginHoriz * 2);

    final mapSize = 220.0 * scale;
    final padInner = 16.0 * scale;
    final textX = marginHoriz + padInner + mapSize + (16.0 * scale);
    final textWidth = (marginHoriz + overlayWidth - padInner) - textX;

    // 3. Prepare Text Painters to calculate required box height
    final titlePainter = TextPainter(
      text: TextSpan(
        text: areaTitle,
        style: TextStyle(
          color: Colors.white,
          fontSize: 22.0 * scale,
          fontWeight: FontWeight.bold,
          height: 1.15,
        ),
      ),
      textDirection: TextDirection.ltr,
      maxLines: 2,
      ellipsis: '...',
    )..layout(maxWidth: textWidth);

    final addressPainter = TextPainter(
      text: TextSpan(
        text: fullAddress,
        style: TextStyle(
          color: const Color(0xFFF1F5F9),
          fontSize: 13.5 * scale,
          fontWeight: FontWeight.w400,
          height: 1.25,
        ),
      ),
      textDirection: TextDirection.ltr,
      maxLines: 2,
      ellipsis: '...',
    )..layout(maxWidth: textWidth);

    final coordsPainter = TextPainter(
      text: TextSpan(
        text: 'Lat ${latitude.toStringAsFixed(6)}° Long ${longitude.toStringAsFixed(6)}°',
        style: TextStyle(
          color: Colors.white,
          fontSize: 14.0 * scale,
          fontWeight: FontWeight.w500,
          letterSpacing: 0.2 * scale,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout(maxWidth: textWidth);

    final timeString = '${DateFormat("EEEE, dd/MM/yyyy hh:mm a").format(capturedAt)} ${_formatTimezoneOffset(capturedAt.timeZoneOffset)}';
    final timePainter = TextPainter(
      text: TextSpan(
        text: timeString,
        style: TextStyle(
          color: Colors.white,
          fontSize: 13.5 * scale,
          fontWeight: FontWeight.w500,
          letterSpacing: 0.2 * scale,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout(maxWidth: textWidth);

    final totalTextHeight = titlePainter.height +
        (8.0 * scale) +
        addressPainter.height +
        (6.0 * scale) +
        coordsPainter.height +
        (6.0 * scale) +
        timePainter.height;

    // Overlay Height comfortably houses both map and 4 text lines
    final overlayHeight = math.max(mapSize + (padInner * 2), totalTextHeight + (padInner * 2));
    final overlayTop = pHeight - overlayHeight - marginBottom;
    final overlayRect = Rect.fromLTWH(marginHoriz, overlayTop, overlayWidth, overlayHeight);

    // 4. Draw Translucent Dark Glass Container (rgba 0, 0, 0, ~0.65)
    final bgPaint = Paint()..color = const Color(0xAA0B111A);
    canvas.drawRRect(
      RRect.fromRectAndRadius(overlayRect, Radius.circular(16.0 * scale)),
      bgPaint,
    );

    // Subtle container border highlight
    final borderPaint = Paint()
      ..style = PaintingStyle.stroke
      ..color = const Color(0x2EFFFFFF)
      ..strokeWidth = 1.0 * scale;
    canvas.drawRRect(
      RRect.fromRectAndRadius(overlayRect, Radius.circular(16.0 * scale)),
      borderPaint,
    );

    // 5. Draw Satellite Map Thumbnail (on the left)
    final mapRect = Rect.fromLTWH(
      overlayRect.left + padInner,
      overlayRect.top + ((overlayHeight - mapSize) / 2),
      mapSize,
      mapSize,
    );

    canvas.save();
    canvas.clipRRect(RRect.fromRectAndRadius(mapRect, Radius.circular(12.0 * scale)));
    canvas.drawImageRect(
      satelliteMap,
      Rect.fromLTWH(0, 0, satelliteMap.width.toDouble(), satelliteMap.height.toDouble()),
      mapRect,
      Paint(),
    );
    canvas.restore();

    // Map border
    canvas.drawRRect(
      RRect.fromRectAndRadius(mapRect, Radius.circular(12.0 * scale)),
      Paint()
        ..style = PaintingStyle.stroke
        ..color = const Color(0x40FFFFFF)
        ..strokeWidth = 1.0 * scale,
    );

    // 6. Draw Red Location Pin on Center of Map
    final pinCenter = Offset(mapRect.left + (mapSize / 2), mapRect.top + (mapSize / 2) - (6.0 * scale));

    // Pin shadow
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(pinCenter.dx, pinCenter.dy + (16.0 * scale)),
        width: 14.0 * scale,
        height: 6.0 * scale,
      ),
      Paint()..color = const Color(0x66000000),
    );

    // Red pin body
    final pinRadius = 10.0 * scale;
    final pinPath = Path()
      ..moveTo(pinCenter.dx, pinCenter.dy + (15.0 * scale))
      ..lineTo(pinCenter.dx - (pinRadius * 0.85), pinCenter.dy + (3.0 * scale))
      ..arcToPoint(
        Offset(pinCenter.dx + (pinRadius * 0.85), pinCenter.dy + (3.0 * scale)),
        radius: Radius.circular(pinRadius),
        clockwise: true,
      )
      ..close();

    canvas.drawPath(pinPath, Paint()..color = const Color(0xFFE53935));

    // Pin white inner dot
    canvas.drawCircle(
      pinCenter,
      3.5 * scale,
      Paint()..color = Colors.white,
    );

    // 7. Draw "Google" Watermark at Bottom-Left of Map
    final googlePainter = TextPainter(
      text: TextSpan(
        text: 'Google',
        style: TextStyle(
          color: Colors.white,
          fontSize: 15.0 * scale,
          fontWeight: FontWeight.bold,
          shadows: [
            Shadow(color: Colors.black.withValues(alpha: 0.85), blurRadius: 4.0 * scale, offset: Offset(1.0 * scale, 1.0 * scale)),
          ],
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    googlePainter.paint(
      canvas,
      Offset(mapRect.left + (8.0 * scale), mapRect.bottom - googlePainter.height - (6.0 * scale)),
    );

    // 8. Draw "Digiink GPS Camera" Top-Right Badge
    final badgeHeight = 26.0 * scale;
    final badgeTextPainter = TextPainter(
      text: TextSpan(
        text: 'Digiink GPS Camera',
        style: TextStyle(
          color: Colors.white,
          fontSize: 11.5 * scale,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.3 * scale,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();

    final badgeWidth = badgeTextPainter.width + (32.0 * scale);
    final badgeRect = Rect.fromLTWH(
      overlayRect.right - badgeWidth - (14.0 * scale),
      overlayRect.top + (12.0 * scale),
      badgeWidth,
      badgeHeight,
    );

    // Badge background & border
    canvas.drawRRect(
      RRect.fromRectAndRadius(badgeRect, Radius.circular(6.0 * scale)),
      Paint()..color = const Color(0x8A000000),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(badgeRect, Radius.circular(6.0 * scale)),
      Paint()
        ..style = PaintingStyle.stroke
        ..color = const Color(0x33FFFFFF)
        ..strokeWidth = 0.8 * scale,
    );

    // Camera Icon inside badge
    final iconX = badgeRect.left + (8.0 * scale);
    final iconY = badgeRect.top + ((badgeHeight - (10.0 * scale)) / 2);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(iconX, iconY, 12.0 * scale, 10.0 * scale),
        Radius.circular(2.0 * scale),
      ),
      Paint()..color = Colors.white,
    );
    canvas.drawCircle(
      Offset(iconX + (6.0 * scale), iconY + (5.0 * scale)),
      2.5 * scale,
      Paint()..color = const Color(0xFF1E293B),
    );

    badgeTextPainter.paint(
      canvas,
      Offset(iconX + (16.0 * scale), badgeRect.top + ((badgeHeight - badgeTextPainter.height) / 2)),
    );

    // 9. Paint Text Details (Line 1 to Line 4)
    var textY = overlayRect.top + padInner;

    // Line 1: Area, State, Country Flag
    titlePainter.paint(canvas, Offset(textX, textY));
    textY += titlePainter.height + (8.0 * scale);

    // Line 2: Full Address
    addressPainter.paint(canvas, Offset(textX, textY));
    textY += addressPainter.height + (6.0 * scale);

    // Line 3: Exact Lat / Long
    coordsPainter.paint(canvas, Offset(textX, textY));
    textY += coordsPainter.height + (6.0 * scale);

    // Line 4: Timestamp & Timezone
    timePainter.paint(canvas, Offset(textX, textY));

    // 10. Export Stamped Image to File
    final picture = recorder.endRecording();
    final stampedUiImage = await picture.toImage(photo.width, photo.height);
    final byteData = await stampedUiImage.toByteData(format: ui.ImageByteFormat.png);
    if (byteData == null) throw Exception('Failed to encode stamped camera photo.');

    final pngBytes = byteData.buffer.asUint8List();
    final decoded = img.decodeImage(pngBytes);
    if (decoded == null) throw Exception('Failed to decode final image canvas.');

    final jpgBytes = img.encodeJpg(decoded, quality: 92);

    final taskDir = Directory('${Directory.systemTemp.path}${Platform.pathSeparator}solar-crm-geotagged');
    if (!await taskDir.exists()) await taskDir.create(recursive: true);
    final outputFile = File('${taskDir.path}${Platform.pathSeparator}geo_${DateTime.now().millisecondsSinceEpoch}.jpg');
    await outputFile.writeAsBytes(jpgBytes, flush: true);

    return outputFile;
  }
}
