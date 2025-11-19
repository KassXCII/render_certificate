const {onRequest} = require("firebase-functions/v2/https");
const {PDFDocument, rgb} = require("pdf-lib");
const fs = require("fs");
const path = require("path");
const fontkit = require("fontkit");

function getAESTFormattedDate() {
  const today = new Date();
  const timeZone = 'Australia/Sydney'; // IANA timezone for AET/AEDT

  // Options for formatting the date parts in the target timezone
  const options = {
    timeZone: timeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };

  // Create a formatter for the 'en-US' locale to get parts like "August", "5", "2025"
  const formatter = new Intl.DateTimeFormat('en-US', options);
  const parts = formatter.formatToParts(today);

  // Helper to find specific parts from the formatted output
  const findPart = (partName) => {
    const part = parts.find(p => p.type === partName);
    return part && part.value;
  };

  const year = findPart('year');
  const month = findPart('month');
  const day = parseInt(findPart('day'), 10);

  // Helper to get the suffix for a number
  function getOrdinalSuffix(d) {
    if (d > 3 && d < 21) return 'th';
    switch (d % 10) {
      case 1:  return "st";
      case 2:  return "nd";
      case 3:  return "rd";
      default: return "th";
    }
  }

  return `${month} ${day}${getOrdinalSuffix(day)}, ${year}`;
}

exports.renderEOFYCertificate = onRequest(async (req, res) => {
    const {
        name,
        animalName,
        nameY,
        dateY,
        animalNameY,
        templateUrl = "https://raisely-images.imgix.net/edgars-mission-best-buddies-new/uploads/best-buddy-certificate-pdf-db23db.pdf",
    } = req.query;

    // Load the template into pdf-lib
    const templateBytes = await fetch(templateUrl)
        .then((r) => r.arrayBuffer())
        .then((buffer) => new Uint8Array(buffer));
 
    const pdfDoc = await PDFDocument.load(templateBytes);

    pdfDoc.registerFontkit(fontkit);
    const fontBytes = fs.readFileSync(
        path.join(__dirname, "bitstream-cooper-md-bt-medium-ttf-40adce.ttf"),
    );

    // Set up font
    const cooperFont = await pdfDoc.embedFont(fontBytes);
    const nameTextSize = 32;
    const dateTextSize = 24;
    const animalNameSize = 24;

    const todaysDate = getAESTFormattedDate();

    const nameWidth = cooperFont.widthOfTextAtSize(name, nameTextSize);
    const dateWidth = cooperFont.widthOfTextAtSize(todaysDate, dateTextSize);
    const animalNameWidth = cooperFont.widthOfTextAtSize(animalName, animalNameSize);

    // Get page
    const pages = pdfDoc.getPages();
    const firstPage = pages[0];

    // Add text
    firstPage.drawText(`${name}`, {
        x: firstPage.getWidth() / 2 - nameWidth / 2,
        // y: 515,
        y: parseInt(nameY),
        size: nameTextSize,
        font: cooperFont,
        color: rgb(0, 0, 0),
    });

    firstPage.drawText(`${todaysDate}`, {
        x: firstPage.getWidth() / 2 - dateWidth / 2,
        // y: 410,
        y: parseInt(dateY),
        size: dateTextSize,
        font: cooperFont,
        color: rgb(0, 0, 0),
    });

    firstPage.drawText(`${animalName}`, {
        x: firstPage.getWidth() / 2 - animalNameWidth / 2,
        // y: 290,
        y: parseInt(animalNameY),
        size: animalNameSize,
        font: cooperFont,
        color: rgb(0, 0, 0),
    });

    const pdfBytes = await pdfDoc.save();
    res.status(200).type("pdf").send(Buffer.from(pdfBytes.buffer, "binary"));
});
