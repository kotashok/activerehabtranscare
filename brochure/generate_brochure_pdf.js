const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

async function generateBrochurePdf() {
  try {
    console.log('Launching browser to generate compact bilingual brochure PDF...');
    const browser = await puppeteer.launch({
      headless: true,
      pipe: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
    });
    const page = await browser.newPage();

    // Set viewport to exact A5 dimensions at 96 DPI (148mm x 210mm)
    // 148mm = 559px, 210mm = 794px at 96 DPI
    await page.setViewport({
      width: 559,
      height: 794,
      deviceScaleFactor: 2
    });
    
    // Load local brochure HTML
    const filePath = path.join(__dirname, 'index.html');
    console.log(`Loading index.html from path: ${filePath}`);
    await page.goto(`file://${filePath}`, { waitUntil: 'networkidle0', timeout: 60000 });
    
    // Wait for all dynamic images (logo, illustrations, QRs) to fully load
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(imgs.map(img => {
        if (img.complete) return;
        return new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = resolve; // Don't block if remote icon has issue
        });
      }));
    });

    // Settle layout
    await new Promise(r => setTimeout(r, 1500));

    console.log('Generating A5 borderless print PDF...');
    const pdfPath = path.join(__dirname, 'brochure.pdf');
    const bilingualPdfPath = path.join(__dirname, 'brochure_bilingual.pdf');

    // Generate A5 portrait borderless PDF with backgrounds enabled
    const pdfBuffer = await page.pdf({
      path: pdfPath,
      format: 'A5',
      landscape: false,
      printBackground: true,
      margin: {
        top: '0mm',
        right: '0mm',
        bottom: '0mm',
        left: '0mm'
      },
      preferCSSPageSize: true
    });

    // Also write brochure_bilingual.pdf
    fs.writeFileSync(bilingualPdfPath, pdfBuffer);

    await browser.close();
    console.log('Successfully generated brochure.pdf and brochure_bilingual.pdf!');

    // Sync to Branding Posters / PDF_format in workspace
    const workspaceFormatDir = path.resolve(__dirname, '..', '..', 'Branding Posters', 'PDF_format');
    if (fs.existsSync(workspaceFormatDir)) {
      fs.copyFileSync(pdfPath, path.join(workspaceFormatDir, 'brochure.pdf'));
      fs.copyFileSync(bilingualPdfPath, path.join(workspaceFormatDir, 'brochure_bilingual.pdf'));
      console.log('Synced to workspace Branding Posters/PDF_format');
    }

    // Sync to external Claude folder if present
    const extDir = 'C:\\Users\\conta\\Documents\\Claude\\Projects\\transcare_rehab\\Branding Posters\\PDF_format';
    if (fs.existsSync(extDir)) {
      fs.copyFileSync(pdfPath, path.join(extDir, 'brochure.pdf'));
      fs.copyFileSync(bilingualPdfPath, path.join(extDir, 'brochure_bilingual.pdf'));
      console.log('Synced to external project Branding Posters/PDF_format');
    }

  } catch (error) {
    console.error('Error generating brochure PDF:', error);
  }
}

generateBrochurePdf();
