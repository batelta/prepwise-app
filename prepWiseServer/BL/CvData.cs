namespace prepWise.BL
{
    public class CvJob { public string Role { get; set; } = ""; public string Company { get; set; } = ""; public string Years { get; set; } = ""; }
    public class CvEducation { public string Degree { get; set; } = ""; public string School { get; set; } = ""; public string Years { get; set; } = ""; }
    public class CvProject { public string Name { get; set; } = ""; public string Description { get; set; } = ""; }

    // What is taken out of a CV. No name, contact details or other personal details.
    public class CvData
    {
        public List<CvEducation> Education { get; set; } = new();
        public List<CvJob> Experience { get; set; } = new();
        public List<string> Skills { get; set; } = new();
        public List<string> Tools { get; set; } = new();
        public List<string> Languages { get; set; } = new();
        public List<CvProject> Projects { get; set; } = new();

        [System.Text.Json.Serialization.JsonIgnore]
        public bool IsEmpty => Education.Count + Experience.Count + Skills.Count + Tools.Count + Projects.Count == 0;

        // It comes from the model or from the app, so the size of everything is limited
        public CvData Clean()
        {
            static string Cut(string? text, int length) { text = text?.Trim() ?? ""; return text.Length > length ? text[..length] : text; }
            static List<string> Names(List<string>? list) =>
                (list ?? new()).Select(x => Cut(x, 100)).Where(x => x != "").Distinct(StringComparer.OrdinalIgnoreCase).Take(40).ToList();
            var tools = Names(Tools);
            return new CvData
            {
                Education = (Education ?? new()).Where(x => x != null).Select(x => new CvEducation { Degree = Cut(x.Degree, 200), School = Cut(x.School, 200), Years = Cut(x.Years, 50) }).Where(x => x.Degree + x.School != "").Take(20).ToList(),
                Experience = (Experience ?? new()).Where(x => x != null).Select(x => new CvJob { Role = Cut(x.Role, 200), Company = Cut(x.Company, 200), Years = Cut(x.Years, 50) }).Where(x => x.Role + x.Company != "").Take(20).ToList(),
                Skills = Names(Skills).Except(tools, StringComparer.OrdinalIgnoreCase).ToList(),
                Tools = tools,
                Languages = Names(Languages),
                Projects = (Projects ?? new()).Where(x => x != null).Select(x => new CvProject { Name = Cut(x.Name, 200), Description = Cut(x.Description, 400) }).Where(x => x.Name + x.Description != "").Take(20).ToList()
            };
        }
    }

    public class CvAnswer
    {
        public bool IsCv { get; set; }
        public string Reply { get; set; } = "";
        public CvData Cv { get; set; } = new();
    }
}
