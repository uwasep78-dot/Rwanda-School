package rw.internconnect.internship;
import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
@Document("internships")
public class Internship {
    @Id private String id;
    private String companySupervisorEmail;
    private String title;
    private String companyName;
    private String description;
    private String programme;
    private String location;
    private String requirements;
    @Indexed private String status = "PUBLISHED";
    private Instant createdAt = Instant.now();
    public String getId(){return id;} public void setId(String v){id=v;}
    public String getCompanySupervisorEmail(){return companySupervisorEmail;} public void setCompanySupervisorEmail(String v){companySupervisorEmail=v;}
    public String getTitle(){return title;} public void setTitle(String v){title=v;}
    public String getCompanyName(){return companyName;} public void setCompanyName(String v){companyName=v;}
    public String getDescription(){return description;} public void setDescription(String v){description=v;}
    public String getProgramme(){return programme;} public void setProgramme(String v){programme=v;}
    public String getLocation(){return location;} public void setLocation(String v){location=v;}
    public String getRequirements(){return requirements;} public void setRequirements(String v){requirements=v;}
    public String getStatus(){return status;} public void setStatus(String v){status=v;}
    public Instant getCreatedAt(){return createdAt;}
}
