using System.Text;
using System.Text.RegularExpressions;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace prepWise.BL
{
    // code: what the app should tell the user. size / type / unreadable / not_cv
    public class CvException : Exception
    {
        public string Code { get; }
        public CvException(string code) : base(code) => Code = code;
    }

    // Reads an uploaded CV in memory. The file is never saved, and its content is never written to the log.
    public class CvFile
    {
        public const int MaxBytes = 5 * 1024 * 1024;
        private const int MaxPages = 10, MaxCharacters = 30000, MinCharacters = 100;

        public string? Text { get; private init; }
        public byte[]? Pdf { get; private init; } // instead of the text: the model reads the pages themselves

        public static CvFile Read(byte[] file)
        {
            if (file.Length > MaxBytes) throw new CvException("size");
            // by the content of the file, the name can say anything
            bool isPdf = file.AsSpan().StartsWith(Encoding.ASCII.GetBytes("%PDF-")), isZip = file.AsSpan().StartsWith(new byte[] { 0x50, 0x4B, 3, 4 });
            if (!isPdf && !isZip) throw new CvException("type");

            string text;
            try
            {
                text = isPdf ? ReadPdf(file) : ReadWord(file);
            }
            catch (Exception ex) when (ex is not CvException) // damaged, or locked with a password
            {
                throw new CvException("unreadable");
            }

            bool hasText = text.Count(char.IsLetter) >= MinCharacters;
            // A scanned PDF has no text, and the text of a Hebrew PDF is often stored backwards
            if (isPdf && (!hasText || text.Any(c => c is >= 'א' and <= 'ת'))) return new CvFile { Pdf = file };
            if (!hasText) throw new CvException("unreadable");
            text = HideContactDetails(text);
            return new CvFile { Text = text.Length > MaxCharacters ? text[..MaxCharacters] : text };
        }

        private static string ReadPdf(byte[] file)
        {
            using var pdf = PdfDocument.Open(file);
            if (pdf.NumberOfPages > MaxPages) throw new CvException("size");
            return string.Join("\n", pdf.GetPages().Select(page => ContentOrderTextExtractor.GetText(page)));
        }

        private static string ReadWord(byte[] file)
        {
            using var stream = new MemoryStream(file);
            // the limit stops a small file that opens into a huge one
            using var word = WordprocessingDocument.Open(stream, false, new OpenSettings { MaxCharactersInPart = 5_000_000 });
            var main = word.MainDocumentPart?.Document?.Body ?? throw new CvException("type"); // another kind of zip
            return string.Join("\n", main.Descendants<Paragraph>().Select(p =>
                string.Concat(p.Descendants().Where(x => x.Ancestors<Paragraph>().First() == p).Select(x => x is Text t ? t.Text : x is TabChar or Break ? " " : ""))));
        }

        // the model does not need them, so they do not leave the server
        private static string HideContactDetails(string text)
        {
            text = Regex.Replace(text, @"[\w.+-]+@[\w-]+(\.[\w-]+)+", "[email]");
            text = Regex.Replace(text, @"(https?://|www\.|linkedin\.com|github\.com)\S*", "[link]", RegexOptions.IgnoreCase);
            // a phone starts with + or 0, so that years such as 2019-2022 stay. Nine digits in a row are an ID number
            return Regex.Replace(text, @"(?<![\d/.])(\+\d{1,3}[ -]?\(?0?\)?|\(?0)\d{1,3}\)?[ -]?\d{3}[ -]?\d{4}(?!\d)|(?<!\d)\d{9}(?!\d)", "[number]");
        }
    }
}
